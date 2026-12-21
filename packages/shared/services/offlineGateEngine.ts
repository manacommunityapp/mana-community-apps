import api, { isServerUnreachable } from './apiClient';
import { gateKeyStore } from './gateKeyStore';
import { gatePassState } from './gatePassState';
import { durableStorageAdapter } from './storageAdapter';
import { requestQueue, QueueIdentity } from './requestQueue';

const ROSTER_KEY = '@mana/gate_signed_roster_v1';
/** Where today's visitors are saved, so that blocking the tablet can remove them too. */
export const visitorListKey = (communityId: number) => `@mana/gate_visitors_today_v1/${communityId}`;
const NONCE_KEY = '@mana/gate_consumed_nonces_v1';
const SEQ_KEY = '@mana/gate_local_seq_v1';
const DEVICE_KEY = '@mana/gate_device_id_v1';

export type GateEntityType = 'VISITOR_PASS' | 'SCHOOL_BUS_ENTRY' | 'DIGITAL_PASS';

export interface SignedPreAuthEntry {
  entityType: GateEntityType;
  entityId: number;
  passCode: string;
  subjectName: string;
  flatOrStop?: string;
  vehicleOrBusRef?: string;
  status: string;
  validFrom?: string;
  validUntil?: string;
  singleUse: boolean;
}

export interface SignedGateRosterBundle {
  communityId: number;
  deviceId: string;
  gateName: string;
  /** False until an admin assigns this tablet a gate. Absent on rosters from older servers. */
  gateAssigned?: boolean;
  /** Kept in secure storage, not with the saved roster. Empty if it is missing, which fails verification. */
  signingSecret: string;
  rosterVersion: number;
  serverEpochMs: number;
  expiresAtEpochMs: number;
  bundleSignature: string;
  /**
   * Signature scheme version. 2 signs the full roster contents (entries +
   * revoked codes). Omitted/1 is the legacy count-only signature kept so
   * bundles issued by older servers continue to verify during rollout.
   */
  signatureVersion?: number;
  entries: SignedPreAuthEntry[];
  revokedPassCodes: string[];
  /** SHA-256 of approved visitors' OTPs, by pass, for checking an OTP offline. Absent from older servers. */
  otpCodes?: { entityId: number; otpHash: string }[];
  /** Signs {@link otpCodes} on its own, so the rest of the roster verifies without it. */
  otpSignature?: string;
  /** Local wall/monotonic anchor recorded at sync time */
  localSyncedAtMs?: number;
}

export interface OfflineEntryRequest {
  identity: QueueIdentity;
  /** Lets a visitor leave when their pass is not on the saved roster. */
  passId?: number;
  passCode: string;
  passNonce: string;
  direction?: 'PICKUP' | 'DROP' | 'CHECK_IN' | 'CHECK_OUT';
}

export interface OfflineApproval {
  approved: boolean;
  reason?: string;
  localSeq?: number;
  entry?: SignedPreAuthEntry;
}

export interface GateMutationAck {
  clientMutationId: string;
  serverChangeId?: number;
  entityId?: number;
  status: 'APPLIED' | 'CONFLICT_SERVER_WINS' | 'CONFLICT_ANOMALY_LOGGED' | 'REJECTED_REPLAY' | 'REJECTED';
  message: string;
  conflictReason?: string;
  offlineOverride?: boolean;
  anomalyLogged?: boolean;
}

export interface BatchSyncResponse {
  deviceId: string;
  totalProcessed: number;
  appliedCount: number;
  conflictCount: number;
  replayRejectedCount: number;
  anomalyCount: number;
  newCheckpointChangeId: number;
  newCheckpointSeq?: number;
  serverEpochMs?: number;
  acks: GateMutationAck[];
}

// Pure-JS HMAC-SHA256 so offline tablet verification & envelope signing run deterministically
// in Hermes/React Native and Jest/Node without extra native module requirements.
function rotr(n: number, x: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(bytes: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = bytes.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, H[i], false);
  return out;
}

function utf8Encode(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return new Uint8Array(bytes);
}

export function sha256Hex(message: string): string {
  return Array.from(sha256Bytes(utf8Encode(message)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hmacSha256Hex(secret: string, message: string): string {
  const blockSize = 64;
  let key = utf8Encode(secret);
  if (key.length > blockSize) key = sha256Bytes(key);
  const kPad = new Uint8Array(blockSize);
  kPad.set(key);
  const oPad = new Uint8Array(blockSize);
  const iPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oPad[i] = kPad[i] ^ 0x5c;
    iPad[i] = kPad[i] ^ 0x36;
  }
  const msgBytes = utf8Encode(message);
  const inner = new Uint8Array(blockSize + msgBytes.length);
  inner.set(iPad);
  inner.set(msgBytes, blockSize);
  const innerHash = sha256Bytes(inner);
  const outer = new Uint8Array(blockSize + innerHash.length);
  outer.set(oPad);
  outer.set(innerHash, blockSize);
  return Array.from(sha256Bytes(outer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** The only roster status that permits an entry, matching the server's own check-in rule. */
const ENTRY_STATUS: Record<GateEntityType, string> = {
  VISITOR_PASS: 'APPROVED',
  DIGITAL_PASS: 'ACTIVE',
  SCHOOL_BUS_ENTRY: 'ACTIVE',
};

/** The backend runs in IST, and sends and reads some times without a zone. */
const SERVER_UTC_OFFSET = '+05:30';
const SERVER_UTC_OFFSET_MS = 5.5 * 3600_000;

function toServerTime(ms: number): string {
  return new Date(ms + SERVER_UTC_OFFSET_MS).toISOString().slice(0, 19);
}

/** Returns NaN for a time that cannot be read. Trims Java's nanoseconds, which Hermes may not parse. */
function parseServerTime(value: string): number {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return NaN;
  const [, minutes, seconds = ':00', fraction = '', zone = SERVER_UTC_OFFSET] = match;
  return Date.parse(`${minutes}${seconds}${fraction.slice(0, 4).padEnd(fraction ? 4 : 0, '0')}${zone}`);
}

const usedPassKey = (entityType: GateEntityType, entityId: number) => `used:${entityType}:${entityId}`;

/** Why this pass may not enter at `nowMs`, or null if it may. */
function entryRefusal(entry: SignedPreAuthEntry, nowMs: number): string | null {
  if (entry.status === 'CHECKED_IN') return 'This visitor is already inside.';
  if (entry.status !== ENTRY_STATUS[entry.entityType]) return 'Pass is not approved for entry.';
  // Negated comparisons so an unreadable time (NaN) refuses entry.
  if (entry.validFrom && !(nowMs >= parseServerTime(entry.validFrom))) return 'Pass is not valid yet.';
  if (entry.validUntil && !(nowMs <= parseServerTime(entry.validUntil))) return 'Pass has expired.';
  return null;
}

/** The roster status, except that a pass whose time is over reads as expired. */
export function passStatusAt(entry: SignedPreAuthEntry, nowMs: number): string {
  const overdue = entry.validUntil && !(nowMs <= parseServerTime(entry.validUntil));
  return overdue && entry.status === ENTRY_STATUS[entry.entityType] ? 'EXPIRED' : entry.status;
}

/** Runs approvals one at a time, so two quick taps cannot both use the same pass. */
let approvalChain: Promise<unknown> = Promise.resolve();

/** Matches the server's label for a tablet that has no gate yet. */
const UNASSIGNED_GATE = 'Unassigned tablet';

const rosterListeners = new Set<() => void>();
let serverReachable = true;
let blocked = false;
let pending = false;
let pendingDeviceId: string | null = null;

/** A new tablet that an admin has not approved yet. */
const isPendingResponse = (err: unknown) =>
  (err as { response?: { status?: number; data?: { error?: string } } } | undefined)?.response?.data?.error === 'GATE_TABLET_PENDING';

/** An admin has blocked this tablet. */
const isBlockedResponse = (err: unknown) =>
  (err as { response?: { status?: number } } | undefined)?.response?.status === 423;

function notifyRosterListeners(): void {
  rosterListeners.forEach((listener) => listener());
}

export const offlineGateEngine = {
  /** False when the last roster refresh could not reach the server, even if the network looks fine. */
  get serverReachable(): boolean {
    return serverReachable;
  },

  /** True once the server has said an admin blocked this tablet. */
  get blocked(): boolean {
    return blocked;
  },

  /** True while this new tablet waits for an admin to approve it. */
  get pending(): boolean {
    return pending;
  },

  /** The code an admin sees for this tablet while it waits. */
  get pendingDeviceId(): string | null {
    return pendingDeviceId;
  },

  /** Called after a roster refresh, which may change this tablet's gate, or after one fails. */
  onRosterChange(listener: () => void): () => void {
    rosterListeners.add(listener);
    return () => { rosterListeners.delete(listener); };
  },

  async getDeviceId(): Promise<string | null> {
    return durableStorageAdapter.getItem(DEVICE_KEY);
  },

  async getOrCreateDeviceId(): Promise<string> {
    const existing = await durableStorageAdapter.getItem(DEVICE_KEY);
    if (existing) return existing;
    const generated = `gate-tablet-${Math.random().toString(36).slice(2, 10)}`;
    await durableStorageAdapter.setItem(DEVICE_KEY, generated);
    return generated;
  },

  async registerAndRefreshRoster(): Promise<SignedGateRosterBundle> {
    const deviceId = await this.getOrCreateDeviceId();
    try {
      const res = await api.post<SignedGateRosterBundle>('/v1/sync/gate/register', { deviceId, gateName: UNASSIGNED_GATE });
      const bundle: SignedGateRosterBundle = { ...res.data, localSyncedAtMs: Date.now() };
      await this.saveRoster(bundle);
      serverReachable = true;
      blocked = false;
      pending = false;
      return bundle;
    } catch (err) {
      serverReachable = !isServerUnreachable(err);
      if (isPendingResponse(err)) {
        // Not approved yet: nothing was ever saved here, so there is nothing to wipe.
        pending = true;
        pendingDeviceId = deviceId;
        blocked = false;
      } else if (isBlockedResponse(err)) {
        // A lost tablet must not keep admitting visitors, or keep their names. Unsent entries stay, for review.
        blocked = true;
        const roster = await this.getCachedRoster();
        if (roster) await durableStorageAdapter.removeItem(visitorListKey(roster.communityId));
        await durableStorageAdapter.removeItem(ROSTER_KEY);
        await gateKeyStore.clear();
      }
      throw err;
    } finally {
      notifyRosterListeners();
    }
  },

  async saveRoster({ signingSecret, ...roster }: SignedGateRosterBundle): Promise<void> {
    await gateKeyStore.set(signingSecret);
    await durableStorageAdapter.setItem(ROSTER_KEY, JSON.stringify(roster));
  },

  async getCachedRoster(): Promise<SignedGateRosterBundle | null> {
    const raw = await durableStorageAdapter.getItem(ROSTER_KEY);
    if (!raw) return null;
    try {
      const roster = JSON.parse(raw) as SignedGateRosterBundle;
      if (roster.signingSecret) {
        // Saved by an older version, with the key alongside. Move the key; if that fails, try again next time.
        await this.saveRoster(roster).catch(() => undefined);
        return roster;
      }
      return { ...roster, signingSecret: (await gateKeyStore.get()) ?? '' };
    } catch {
      return null;
    }
  },

  /** The saved roster, if it is genuine and belongs to this community. It may have expired. */
  async getTrustedRoster(communityId: number | null): Promise<{ bundle: SignedGateRosterBundle } | { reason: string }> {
    const bundle = await this.getCachedRoster();
    if (!bundle) return { reason: 'No offline pre-authorized roster cached on this tablet.' };
    if (!this.verifyBundleSignature(bundle)) return { reason: 'Roster signature verification failed.' };
    if (bundle.communityId !== communityId) {
      return { reason: 'The offline pass list is for a different community. Reconnect to refresh.' };
    }
    return { bundle };
  },

  /**
   * The approved visitor whose OTP this is, from the saved roster, or null. Only used when the
   * OTP list carries a valid signature, so codes cannot be added on the tablet.
   */
  findEntryByOtp(bundle: SignedGateRosterBundle, otp: string): SignedPreAuthEntry | null {
    const code = otp.trim();
    if (!/^\d{6}$/.test(code) || !bundle.otpCodes?.length || !bundle.otpSignature) return null;
    const base = `${bundle.communityId}|${bundle.deviceId}|${bundle.rosterVersion}|${bundle.serverEpochMs}`;
    const listed = [...bundle.otpCodes].sort((a, b) => a.entityId - b.entityId).map((o) => `${o.entityId}~${o.otpHash}`).join(';');
    if (hmacSha256Hex(bundle.signingSecret, `${base}|otp|${listed}`) !== bundle.otpSignature) return null;
    const hash = sha256Hex(code);
    const match = bundle.otpCodes.find((o) => o.otpHash === hash);
    if (!match) return null;
    return bundle.entries.find((e) => e.entityType === 'VISITOR_PASS' && e.entityId === match.entityId) ?? null;
  },

  verifyBundleSignature(bundle: SignedGateRosterBundle): boolean {
    const base = `${bundle.communityId}|${bundle.deviceId}|${bundle.rosterVersion}|${bundle.serverEpochMs}`;

    if (bundle.signatureVersion === 2) {
      // v2: bind the signature to every roster field, so entries cannot be
      // edited on-device without invalidating the bundle.
      const entries = bundle.entries
        .map((e) =>
          [
            e.entityType,
            e.entityId,
            e.passCode,
            e.subjectName,
            e.flatOrStop ?? '',
            e.vehicleOrBusRef ?? '',
            e.status,
            e.validFrom ?? '',
            e.validUntil ?? '',
            e.singleUse ? '1' : '0',
          ].join('~'),
        )
        .join(';');
      const revoked = [...bundle.revokedPassCodes].sort().join(',');
      const canonical = `${base}|${entries}|${revoked}`;
      return hmacSha256Hex(bundle.signingSecret, canonical) === bundle.bundleSignature;
    }

    // Legacy count-only signature. Retained for backward compatibility until
    // the backend starts issuing signatureVersion: 2 bundles.
    const canonical = `${base}|${bundle.entries.length}|${bundle.revokedPassCodes.length}`;
    return hmacSha256Hex(bundle.signingSecret, canonical) === bundle.bundleSignature;
  },

  adjustedNowMs(bundle: SignedGateRosterBundle): number {
    const elapsedSinceSync = Math.max(0, Date.now() - (bundle.localSyncedAtMs ?? Date.now()));
    return bundle.serverEpochMs + elapsedSinceSync;
  },

  async isNonceConsumed(passNonce: string): Promise<boolean> {
    const raw = await durableStorageAdapter.getItem(NONCE_KEY);
    if (!raw) return false;
    try {
      const set = JSON.parse(raw) as string[];
      return Array.isArray(set) && set.includes(passNonce);
    } catch {
      return false;
    }
  },

  async markNonceConsumed(passNonce: string): Promise<void> {
    const raw = await durableStorageAdapter.getItem(NONCE_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(passNonce)) {
      list.push(passNonce);
      // Keep bounded rolling window of recent nonces locally
      const trimmed = list.length > 1000 ? list.slice(list.length - 1000) : list;
      await durableStorageAdapter.setItem(NONCE_KEY, JSON.stringify(trimmed));
    }
  },

  async markPassUsed(entityType: GateEntityType, entityId: number): Promise<void> {
    await this.markNonceConsumed(usedPassKey(entityType, entityId));
  },

  async nextLocalSeq(): Promise<number> {
    const raw = await durableStorageAdapter.getItem(SEQ_KEY);
    const next = (raw ? parseInt(raw, 10) || 0 : 0) + 1;
    await durableStorageAdapter.setItem(SEQ_KEY, String(next));
    return next;
  },

  /**
   * Verifies a pre-authorized pass offline against the signed roster, blocks revoked/expired
   * entries, passes already used or inside, and duplicate nonces/screenshots, signs the mutation with the device secret,
   * and enqueues it durably for batch reconciliation on reconnect.
   */
  async approveEntryOffline(params: OfflineEntryRequest): Promise<OfflineApproval> {
    const result = approvalChain.then(() => this.decideOffline(params));
    approvalChain = result.catch(() => undefined);
    return result;
  },

  /** Use `approveEntryOffline`, which serialises calls to this. */
  async decideOffline(params: OfflineEntryRequest): Promise<OfflineApproval> {
    const roster = await this.getTrustedRoster(params.identity.communityId);
    if ('reason' in roster) return { approved: false, reason: roster.reason };
    const { bundle } = roster;
    const nowAdjusted = this.adjustedNowMs(bundle);
    // Leaving is never blocked by entry rules: an old roster, or an expired or used pass, must still allow an exit.
    const isEntry = params.direction !== 'CHECK_OUT';
    if (isEntry && nowAdjusted > bundle.expiresAtEpochMs) {
      return { approved: false, reason: 'Offline rush roster window has expired. Reconnect to refresh.' };
    }
    if (isEntry && bundle.revokedPassCodes.includes(params.passCode)) {
      return { approved: false, reason: 'Pass has been revoked or cancelled.' };
    }
    let entry = bundle.entries.find((e) => e.passCode === params.passCode);
    if (!entry && !isEntry && params.passId != null) {
      entry = {
        entityType: 'VISITOR_PASS', entityId: params.passId, passCode: params.passCode,
        subjectName: '', status: 'CHECKED_IN', singleUse: true,
      };
    }
    if (!entry) {
      return { approved: false, reason: 'Pass is not in the pre-authorized community roster.' };
    }
    if (!isEntry && entry.entityType === 'VISITOR_PASS' && (await gatePassState.lastStatus(entry.entityId)) === 'CHECKED_OUT') {
      return { approved: false, reason: 'This visitor has already left.' };
    }
    if (isEntry) {
      const refusal = entryRefusal(entry, nowAdjusted);
      if (refusal) return { approved: false, reason: refusal };
      if (entry.singleUse && (await this.isNonceConsumed(usedPassKey(entry.entityType, entry.entityId)))) {
        return { approved: false, reason: 'This pass has already been used.' };
      }
    }
    if (await this.isNonceConsumed(params.passNonce)) {
      return { approved: false, reason: 'Replay blocked: pass nonce already consumed offline on this tablet.' };
    }

    const localSeq = await this.nextLocalSeq();
    const mutationId = `gate-${bundle.deviceId}-${localSeq}-${Date.now().toString(36)}`;
    const canonical = `${bundle.deviceId}|${mutationId}|${localSeq}|${entry.entityType}|${entry.passCode}|${params.passNonce}`;
    const deviceSignature = hmacSha256Hex(bundle.signingSecret, canonical);
    const occurredAt = toServerTime(nowAdjusted);

    await this.markNonceConsumed(params.passNonce);
    if (isEntry && entry.singleUse) await this.markPassUsed(entry.entityType, entry.entityId);
    await requestQueue.enqueue(
      {
        type:
          entry.entityType === 'SCHOOL_BUS_ENTRY'
            ? 'GATE_SCHOOL_BUS_ENTRY'
            : entry.entityType === 'DIGITAL_PASS'
            ? 'GATE_DIGITAL_PASS_SCAN'
            : 'GATE_VISITOR_CHECK_IN',
        entityId: entry.entityId,
        passCode: entry.passCode,
        gate: bundle.gateAssigned ? bundle.gateName : UNASSIGNED_GATE,
        direction: params.direction ?? 'PICKUP',
        passNonce: params.passNonce,
        localSeq,
        deviceId: bundle.deviceId,
        deviceSignature,
        occurredAt,
      },
      params.identity,
      mutationId,
    );
    if (entry.entityType === 'VISITOR_PASS') {
      await gatePassState.record(entry.entityId, isEntry ? 'CHECKED_IN' : 'CHECKED_OUT');
    }

    return { approved: true, localSeq, entry };
  },
};
