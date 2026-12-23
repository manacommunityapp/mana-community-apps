import { isServerUnreachable } from './apiClient';
import { gatePassState, type GateVisitor } from './gatePassState';
import { offlineGateEngine, passStatusAt, visitorListKey, type SignedPreAuthEntry } from './offlineGateEngine';
import { durableStorageAdapter } from './storageAdapter';
import { visitorService, type VisitorDto } from './visitorService';

interface SavedList {
  savedAt: number;
  visitors: VisitorDto[];
}

export interface GateVisitorList {
  visitors: GateVisitor[];
  /** When the list was saved, if it did not just come from the server. */
  savedAt: number | null;
}

async function readSavedList(communityId: number): Promise<SavedList | null> {
  try {
    return JSON.parse((await durableStorageAdapter.getItem(visitorListKey(communityId))) ?? 'null') as SavedList | null;
  } catch {
    return null;
  }
}

function toVisitor(entry: SignedPreAuthEntry, nowMs: number): VisitorDto {
  return {
    id: entry.entityId,
    passCode: entry.passCode,
    visitorName: entry.subjectName,
    flatNumber: entry.flatOrStop,
    vehicleNumber: entry.vehicleOrBusRef,
    purpose: '',
    passType: 'GUEST',
    status: passStatusAt(entry, nowMs),
  };
}

/** Today's visitors from the server, or the copy saved on this tablet. */
export async function loadGateVisitors(communityId: number, isOnline: boolean): Promise<GateVisitorList> {
  if (offlineGateEngine.blocked) return { visitors: [], savedAt: null };
  if (isOnline) {
    try {
      const askedAt = Date.now();
      const visitors = await visitorService.getTodaysPasses();
      // Photos are large and are not needed to admit anyone.
      const saved: SavedList = { savedAt: askedAt, visitors: visitors.map(({ visitorPhoto: _photo, ...rest }) => rest) };
      await durableStorageAdapter.setItem(visitorListKey(communityId), JSON.stringify(saved)).catch(() => undefined);
      return { visitors: await gatePassState.applyTo(visitors, askedAt), savedAt: null };
    } catch {
      // Fall back to the saved copy, which the screen labels with its time.
    }
  }

  const saved = await readSavedList(communityId);
  if (saved) return { visitors: await gatePassState.applyTo(saved.visitors, saved.savedAt), savedAt: saved.savedAt };

  // This tablet has not opened the list yet, but it has the signed pass list.
  const roster = await offlineGateEngine.getTrustedRoster(communityId);
  if ('reason' in roster) return { visitors: [], savedAt: null };
  const { bundle } = roster;
  const now = offlineGateEngine.adjustedNowMs(bundle);
  const syncedAt = bundle.localSyncedAtMs ?? 0;
  const visitors = bundle.entries
    .filter((entry) => entry.entityType === 'VISITOR_PASS')
    .map((entry) => toVisitor(entry, now))
    .filter((visitor) => visitor.status === 'APPROVED' || visitor.status === 'CHECKED_IN');
  return { visitors: await gatePassState.applyTo(visitors, syncedAt), savedAt: syncedAt };
}

const lastTenDigits = (value?: string): string => (value ?? '').replace(/\D/g, '').slice(-10);

async function findSavedPass(passCode: string, communityId: number): Promise<GateVisitor> {
  const roster = await offlineGateEngine.getTrustedRoster(communityId);
  if ('bundle' in roster) {
    const { bundle } = roster;
    if (bundle.revokedPassCodes.includes(passCode)) throw new Error('Pass has been revoked or cancelled.');
    // A pass code, or else an approved visitor's 6-digit OTP from the signed list.
    const entry = bundle.entries.find((e) => e.entityType === 'VISITOR_PASS' && e.passCode === passCode)
      ?? offlineGateEngine.findEntryByOtp(bundle, passCode);
    if (entry) {
      const visitor = toVisitor(entry, offlineGateEngine.adjustedNowMs(bundle));
      return (await gatePassState.applyTo([visitor], bundle.localSyncedAtMs ?? 0))[0];
    }
  }
  const saved = await readSavedList(communityId);
  const queryPhone = lastTenDigits(passCode);
  const visitor = saved?.visitors.find(
    (v) => v.passCode === passCode || (queryPhone.length === 10 && lastTenDigits(v.visitorPhone) === queryPhone),
  );
  if (saved && visitor) return (await gatePassState.applyTo([visitor], saved.savedAt))[0];
  throw new Error(
    'reason' in roster
      ? roster.reason
      : 'This pass, OTP, or phone number is not on the list saved on this tablet.',
  );
}

/** Looks up a scanned or typed pass. Uses the saved passes only when the server cannot be reached. */
export async function findGatePass(passCode: string, communityId: number | null, isOnline: boolean): Promise<GateVisitor> {
  if (isOnline) {
    try {
      const visitor = await visitorService.verifyPass(passCode);
      if (visitor.groupInvite) return visitor;
      return (await gatePassState.applyTo([visitor], Date.now()))[0];
    } catch (err) {
      if (!isServerUnreachable(err)) {
        const reason = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        throw reason ? new Error(reason) : err;
      }
    }
  }
  if (communityId == null) throw new Error('This pass cannot be checked without a connection. Please try again.');
  return findSavedPass(passCode, communityId);
}
