import { gatePassState } from './gatePassState';
import { offlineGateEngine } from './offlineGateEngine';
import { requestQueue, type QueueIdentity } from './requestQueue';
import { durableStorageAdapter } from './storageAdapter';
import { VisitorActionError, visitorService, type VisitorDto } from './visitorService';

type SavedOrRefused =
  /** Saved on this tablet; waiting to sync. */
  | { outcome: 'QUEUED' }
  | { outcome: 'REFUSED'; reason: string };
export type GateCheckInResult = { outcome: 'ENTERED' } | SavedOrRefused;
export type GateCheckOutResult = { outcome: 'LEFT' } | SavedOrRefused;

interface GateAction {
  pass: Pick<VisitorDto, 'id' | 'passCode'>;
  isOnline: boolean;
  identity: QueueIdentity | null;
}

/** Tries the server. Returns null if it was never reached, so the tablet may decide instead. */
async function askServer(action: () => Promise<unknown>): Promise<{ ok: true } | { ok: false; reason: string } | null> {
  try {
    await action();
    return { ok: true };
  } catch (err) {
    if (err instanceof VisitorActionError && err.serverUnreachable) return null;
    return { ok: false, reason: err instanceof Error ? err.message : 'That did not work. Please try again.' };
  }
}

async function saveOnTablet(
  { pass, identity }: GateAction,
  direction: 'CHECK_IN' | 'CHECK_OUT',
): Promise<SavedOrRefused> {
  if (!identity || !pass.passCode) {
    return { outcome: 'REFUSED', reason: 'This pass cannot be checked without a connection. Please try again.' };
  }
  const saved = await offlineGateEngine.approveEntryOffline({
    identity,
    passId: pass.id,
    passCode: pass.passCode,
    // The direction keeps a quick exit from looking like a replay of the entry.
    passNonce: `${pass.passCode}-${direction}-${Math.floor(Date.now() / 30_000)}`,
    direction,
  });
  return saved.approved
    ? { outcome: 'QUEUED' }
    : { outcome: 'REFUSED', reason: saved.reason ?? 'Could not save this without a connection.' };
}

async function saveOfflinePhoto(
  { pass, identity, photo }: GateAction & { photo?: string },
): Promise<void> {
  if (!photo || !identity) return;
  const id = `photo-${pass.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const photoKey = `@mana/gate_photo_v1/${id}`;
  try {
    await durableStorageAdapter.setItem(photoKey, photo);
    await requestQueue.enqueue(
      { type: 'VISITOR_PHOTO', passId: pass.id, passCode: pass.passCode, photoKey },
      identity,
      id,
    );
  } catch {
    // Do not drop an approved entry or leave an orphaned photo blob if storage fails.
    await durableStorageAdapter.removeItem(photoKey).catch(() => undefined);
  }
}

/**
 * Checks a visitor in, using the offline roster only when the server cannot be
 * reached. A refusal from the server is final.
 *
 * After a timeout the server may already have recorded the entry. A valid pass
 * is still admitted, and the server logs the duplicate for review on sync.
 */
export async function checkInAtGate(params: GateAction & { photo?: string }): Promise<GateCheckInResult> {
  if (params.isOnline) {
    const answer = await askServer(() => visitorService.checkIn(params.pass.id, params.photo));
    if (answer) return answer.ok ? { outcome: 'ENTERED' } : { outcome: 'REFUSED', reason: answer.reason };
  }
  const result = await saveOnTablet(params, 'CHECK_IN');
  if (result.outcome === 'QUEUED' && params.photo) {
    await saveOfflinePhoto(params);
  }
  return result;
}

/** Checks a visitor out, saving the exit on the tablet when the server cannot be reached. */
export async function checkOutAtGate(params: GateAction): Promise<GateCheckOutResult> {
  // The server would refuse an exit for an entry it has not received, so that exit queues behind the entry.
  if (params.isOnline && !(await gatePassState.isUnsent(params.pass.id))) {
    const answer = await askServer(() => visitorService.checkOut(params.pass.id));
    if (answer) return answer.ok ? { outcome: 'LEFT' } : { outcome: 'REFUSED', reason: answer.reason };
  }
  return saveOnTablet(params, 'CHECK_OUT');
}
