import api from './apiClient';
import { secureLog } from '@/security';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

export type KioskPunchType = 'CLOCK_IN' | 'CLOCK_OUT' | 'GATE_ACCESS' | 'VISITOR_CHECKIN';

export interface MobileAttestationCredentials {
  deviceId: string;
  turnstileIdentifier: string;
  deviceName: string;
  communityId: number;
  hmacSecret: string;
}

export interface VerifierStatus {
  configured: boolean;
  engine: string;
}

export interface MobileOfflinePunch {
  id: string;
  turnstileIdentifier: string;
  punchType: KioskPunchType;
  faceImageBase64?: string;
  userFullName?: string;
  userType?: 'RESIDENT' | 'STAFF' | 'GUARD' | 'VISITOR';
  roleName?: string;
  timestamp: string;
  confidenceScore?: number;
  latitude?: number;
  longitude?: number;
  isLivenessVerified?: boolean;
  deviceId?: string;
  deviceSignature?: string;
  synced: boolean;
  syncedAt?: string;
}

export interface KioskAttendanceRequest {
  turnstileIdentifier: string;
  faceImageBase64: string;
  punchType: KioskPunchType;
  deviceTimestampRaw: string;
  latitude?: number;
  longitude?: number;
  deviceId?: string;
  deviceSignature?: string;
}

export interface KioskAttendanceResult extends FaceVerificationResult {
  shiftName?: string;
  workHoursToday?: string;
  punchType: KioskPunchType;
  contractorAgencyName?: string;
  autoAssignedShift?: boolean;
}

export interface TurnstileDto {
  id: number;
  societyId: number;
  turnstileCode: string;
  turnstileName: string;
  gateLocation: string;
  turnstileType: 'PEDESTRIAN_IN' | 'PEDESTRIAN_OUT' | 'BIDIRECTIONAL';
  ipAddress?: string;
  relayPin?: number;
  status: 'ONLINE' | 'OFFLINE' | 'LOCKED' | 'MAINTENANCE';
  confidenceThreshold: number;
  unlockDurationSeconds: number;
  lastHeartbeat?: string;
}

export interface FaceVerificationRequest {
  societyId: number;
  turnstileCode: string;
  faceEmbeddingVector?: number[];
  faceSnapshotBase64?: string;
  confidenceScore: number;
  timestamp: string;
}

export interface FaceVerificationResult {
  decision: 'ACCESS_GRANTED' | 'ACCESS_DENIED' | 'TIME_RESTRICTED' | 'LOCKDOWN_BLOCKED';
  userId?: number;
  userFullName?: string;
  userType?: 'RESIDENT' | 'STAFF' | 'GUARD' | 'VISITOR';
  roleName?: string;
  confidenceScore: number;
  reason: string;
  relayPulseDurationMs: number;
  turnstileCode: string;
}

export interface StaffScheduleRuleDto {
  staffId: number;
  staffName: string;
  role: string;
  allowedStartTime: string;
  allowedEndTime: string;
  allowedDaysOfWeek: string[];
  isActive: boolean;
}

const OFFLINE_PUNCHES_STORAGE_KEY = '@mana_mobile_offline_punches';
const ATTESTATION_SECURE_KEY = 'mana_mobile_kiosk_attestation';

/**
 * Serialises read-modify-write access to the offline punch log. Without this,
 * two punches recorded concurrently read the same array and the second write
 * drops the first.
 */
let offlinePunchLock: Promise<unknown> = Promise.resolve();
function withPunchLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = offlinePunchLock.then(fn, fn);
  offlinePunchLock = next.then(() => undefined, () => undefined);
  return next;
}

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(padLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, H[i], false);
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);
}

/** RFC 2104 byte-level HMAC-SHA256 compatible with Java Mac.getInstance("HmacSHA256"). */
async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const blockSize = 64;
  const enc = new TextEncoder();
  let keyBytes: Uint8Array = enc.encode(secret);
  if (keyBytes.length > blockSize) keyBytes = sha256Bytes(keyBytes);

  const kPad = new Uint8Array(blockSize);
  kPad.set(keyBytes);

  const oKey = new Uint8Array(blockSize);
  const iKey = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKey[i] = kPad[i] ^ 0x5c;
    iKey[i] = kPad[i] ^ 0x36;
  }

  const msgBytes = enc.encode(message);
  const innerInput = new Uint8Array(blockSize + msgBytes.length);
  innerInput.set(iKey);
  innerInput.set(msgBytes, blockSize);
  const innerDigest = sha256Bytes(innerInput);

  const outerInput = new Uint8Array(blockSize + 32);
  outerInput.set(oKey);
  outerInput.set(innerDigest, blockSize);
  return toHex(sha256Bytes(outerInput));
}

export const biometricAccessService = {
  /**
   * Register the signed-in member's own face so attendance selfies can be matched. The server needs the
   * BIOMETRIC consent first and extracts the template itself; the photo is not stored on the phone.
   */
  async enrollMyFace(req: { userId: number; communityId: number; personName: string; faceImageBase64: string; personType?: 'DOMESTIC_STAFF' | 'VENDOR_WORKER' | 'SECURITY_GUARD' | 'RESIDENT' }): Promise<void> {
    await api.post('/v1/access/turnstiles/enroll', { personType: 'DOMESTIC_STAFF', ...req });
  },

  async getVerifierStatus(): Promise<VerifierStatus> {
    try {
      const res = await api.get<VerifierStatus>('/api/v1/access/turnstiles/verifier-status');
      return res.data;
    } catch {
      return { configured: false, engine: 'UNREACHABLE' };
    }
  },

  async attestKioskDevice(turnstileIdentifier: string, deviceName: string): Promise<MobileAttestationCredentials> {
    const res = await api.post<MobileAttestationCredentials>(
      `/api/v1/access/turnstiles/${encodeURIComponent(turnstileIdentifier)}/attest-device`,
      { deviceName },
    );
    await SecureStore.setItemAsync(ATTESTATION_SECURE_KEY, JSON.stringify(res.data));
    return res.data;
  },

  async getStoredAttestation(): Promise<MobileAttestationCredentials | null> {
    try {
      const raw = await SecureStore.getItemAsync(ATTESTATION_SECURE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  async signImageCapture(
    creds: MobileAttestationCredentials,
    turnstileIdentifier: string,
    timestampRaw: string,
    faceImageBase64: string,
  ): Promise<string> {
    const imgHash = await sha256Hex(faceImageBase64);
    return hmacSha256Hex(creds.hmacSecret, `${turnstileIdentifier}|${timestampRaw}|${imgHash}`);
  },

  async signOfflineRecord(
    creds: MobileAttestationCredentials,
    turnstileIdentifier: string,
    punchId: string,
    timestampRaw: string,
    faceImageBase64: string,
  ): Promise<string> {
    const imgHash = await sha256Hex(faceImageBase64);
    return hmacSha256Hex(creds.hmacSecret, `${turnstileIdentifier}|${punchId}|${timestampRaw}|${imgHash}`);
  },

  async getTurnstiles(societyId: number = 1): Promise<TurnstileDto[]> {
    try {
      const res = await api.get<TurnstileDto[]>(`/api/v1/access/turnstiles?societyId=${societyId}`);
      return res.data ?? [];
    } catch (err) {
      secureLog.warn('BiometricAccess: failed to load turnstiles', err);
      throw err;
    }
  },

  async verifyFace(req: FaceVerificationRequest): Promise<FaceVerificationResult> {
    try {
      const res = await api.post<FaceVerificationResult>('/api/v1/access/turnstiles/verify-face', req);
      return res.data;
    } catch (err) {
      secureLog.warn('BiometricAccess: verifyFace request failed', err);
      throw err;
    }
  },

  async recordKioskAttendance(req: KioskAttendanceRequest): Promise<KioskAttendanceResult> {
    try {
      const res = await api.post<KioskAttendanceResult>('/api/v1/access/turnstiles/kiosk-attendance', req);
      return res.data;
    } catch (err) {
      secureLog.warn('BiometricAccess: kiosk-attendance request failed', err);
      throw err;
    }
  },

  // ── Offline Queue Methods ──────────────────────────────────────────────────
  async getOfflinePunches(): Promise<MobileOfflinePunch[]> {
    try {
      const raw = await AsyncStorage.getItem(OFFLINE_PUNCHES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  async saveOfflinePunch(punch: MobileOfflinePunch): Promise<void> {
    try {
      await withPunchLock(async () => {
        const list = await this.getOfflinePunches();
        list.push(punch);
        await AsyncStorage.setItem(OFFLINE_PUNCHES_STORAGE_KEY, JSON.stringify(list));
      });
    } catch (e) {
      secureLog.warn('Failed to save mobile offline punch', e);
    }
  },

  async syncOfflinePunches(): Promise<{ synced: number; failed: number }> {
    return withPunchLock(async () => {
      const list = await this.getOfflinePunches();
      const pending = list.filter((p) => !p.synced);
      if (pending.length === 0) return { synced: 0, failed: 0 };

      let synced = 0;
      let failed = 0;

      try {
        const response = await api.post<{ syncedCount?: number; failedCount?: number }>(
          '/api/v1/access/turnstiles/sync-offline-punches',
          { punches: pending },
        );
        synced = response.data?.syncedCount ?? 0;
        failed = response.data?.failedCount ?? pending.length - synced;
      } catch (err) {
        secureLog.warn('BiometricAccess: offline punch sync failed', err);
        return { synced: 0, failed: pending.length };
      }

      // Remove queued entries only after the server confirms every record was accepted.
      const remaining = synced === pending.length && failed === 0
        ? list.filter((p) => !pending.some((s) => s.id === p.id))
        : list;
      await AsyncStorage.setItem(OFFLINE_PUNCHES_STORAGE_KEY, JSON.stringify(remaining));

      return { synced, failed };
    });
  },

  async triggerManualRelay(turnstileId: number, durationSec: number = 3): Promise<{ success: boolean; message: string }> {
    const res = await api.post(`/v1/access/turnstiles/${turnstileId}/relay-unlock`, { durationSeconds: durationSec });
    return res.data;
  },

  async getBiometricDeltasSince(communityId: number, sinceVersion = 0): Promise<any[]> {
    const res = await api.get<any[]>(`/api/v1/access/turnstiles/deltas/${communityId}`, {
      params: { sinceVersion },
    });
    return res.data ?? [];
  },

  async revokeBiometricKillSwitch(userId: number, reason?: string): Promise<any> {
    const res = await api.post<any>(`/api/v1/access/turnstiles/revoke/${userId}`, { reason });
    return res.data;
  },

  async evaluateApbSwipe(payload: {
    communityId?: number;
    zoneId?: string;
    credentialId: string;
    direction?: 'ENTRY' | 'EXIT';
    turnstileId?: string;
    irPersonsDetected?: number;
  }): Promise<any> {
    const res = await api.post<any>('/api/v1/access/turnstiles/apb-swipe', payload);
    return res.data;
  },
};

