import { AxiosError, type AxiosResponse } from 'axios';
import api from '@/services/apiClient';
import { checkInAtGate } from '@/services/gateCheckIn';
import { hmacSha256Hex, offlineGateEngine, type SignedGateRosterBundle, type SignedPreAuthEntry } from '@/services/offlineGateEngine';
import { requestQueue } from '@/services/requestQueue';

const mockStore = new Map<string, string>();
const mockSecure = new Map<string, string>();
const mockPut = jest.spyOn(api, 'put');

jest.mock('@/services/storageAdapter', () => ({
  durableStorageAdapter: {
    getItem: (k: string) => Promise.resolve(mockStore.get(k) ?? null),
    setItem: (k: string, v: string) => { mockStore.set(k, v); return Promise.resolve(); },
    removeItem: (k: string) => { mockStore.delete(k); return Promise.resolve(); },
    isMmkvActive: () => false,
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: (k: string) => Promise.resolve(mockSecure.get(k) ?? null),
  setItemAsync: (k: string, v: string) => { mockSecure.set(k, v); return Promise.resolve(); },
  deleteItemAsync: (k: string) => { mockSecure.delete(k); return Promise.resolve(); },
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: {} }));

// 10:00 IST, as a server in India would see it.
const NOW = Date.parse('2026-12-20T10:00:00+05:30');
const SECRET = 'a'.repeat(64);
const identity = { userId: 55, communityId: 1 };
const pass = { id: 7, passCode: 'VP-7' };

function cacheRoster(entry: Partial<SignedPreAuthEntry> = {}, bundle: Partial<SignedGateRosterBundle> = {}) {
  const e: SignedPreAuthEntry = {
    entityType: 'VISITOR_PASS', entityId: 7, passCode: 'VP-7', subjectName: 'Ravi', status: 'APPROVED',
    validFrom: '2026-12-20T09:00:00.123456789', validUntil: '2026-12-20T12:00', singleUse: true, ...entry,
  };
  const b = {
    communityId: 1, deviceId: 'tablet-1', gateName: 'Main Gate', signingSecret: SECRET, rosterVersion: 1,
    serverEpochMs: NOW, expiresAtEpochMs: NOW + 4 * 3600_000, signatureVersion: 2, entries: [e],
    revokedPassCodes: [], localSyncedAtMs: NOW, ...bundle,
  };
  const fields = [e.entityType, e.entityId, e.passCode, e.subjectName, '', '', e.status, e.validFrom ?? '', e.validUntil ?? '', e.singleUse ? '1' : '0'];
  const signed = `${b.communityId}|${b.deviceId}|${b.rosterVersion}|${b.serverEpochMs}|${fields.join('~')}|`;
  mockStore.set('@mana/gate_signed_roster_v1', JSON.stringify({ ...b, bundleSignature: hmacSha256Hex(SECRET, signed) }));
}

const serverError = (status: number, message?: string) =>
  new AxiosError('failed', 'ERR_BAD_RESPONSE', undefined, undefined, { status, data: { message } } as AxiosResponse);
const checkIn = (over: Partial<Parameters<typeof checkInAtGate>[0]> = {}) =>
  checkInAtGate({ pass, isOnline: true, identity, ...over });
const queued = async () => (await requestQueue.getAll()).length;

describe('checkInAtGate', () => {
  let dateNow: jest.SpyInstance;

  beforeEach(() => {
    mockStore.clear();
    mockSecure.clear();
    mockPut.mockReset();
    dateNow = jest.spyOn(Date, 'now').mockReturnValue(NOW);
    cacheRoster();
  });
  afterEach(() => dateNow.mockRestore());

  it.each([400, 401, 403, 404, 409, 429, 500])('keeps a %i from the server as a refusal even when the cached pass looks valid', async (status) => {
    mockPut.mockRejectedValue(serverError(status, 'Pass is not in APPROVED status.'));
    expect(await checkIn()).toEqual({ outcome: 'REFUSED', reason: 'Pass is not in APPROVED status.' });
    expect(await queued()).toBe(0);
  });

  it.each([
    ['lost connection', new AxiosError('Network Error', 'ERR_NETWORK')],
    ['timeout', new AxiosError('timeout', 'ECONNABORTED')],
    ['backend down behind the proxy', serverError(503)],
  ])('uses the cached roster after a %s', async (_name, error) => {
    mockPut.mockRejectedValue(error);
    expect(await checkIn()).toEqual({ outcome: 'QUEUED' });
    expect(await queued()).toBe(1);
  });

  it('refuses when the failure was not a network problem', async () => {
    mockPut.mockRejectedValue(new Error('No refresh token available'));
    expect((await checkIn()).outcome).toBe('REFUSED');
  });

  it('does not call the server when the tablet is offline', async () => {
    expect((await checkIn({ isOnline: false })).outcome).toBe('QUEUED');
    expect(mockPut).not.toHaveBeenCalled();
  });

  it.each([
    ['its assigned gate', { gateName: 'North Gate', gateAssigned: true }, 'North Gate'],
    ['no gate rather than a guess', { gateName: 'Main Gate', gateAssigned: false }, 'Unassigned tablet'],
  ])('records an offline entry against %s', async (_name, bundle, gate) => {
    cacheRoster({}, bundle);
    await checkIn({ isOnline: false });
    expect((await requestQueue.getAll())[0].operation).toMatchObject({ gate });
  });

  it('refuses a second offline use, however much later', async () => {
    await checkIn({ isOnline: false });
    dateNow.mockReturnValue(NOW + 10 * 60_000);
    expect(await checkIn({ isOnline: false })).toEqual({ outcome: 'REFUSED', reason: 'This pass has already been used.' });
    expect(await queued()).toBe(1);
  });

  it('refuses offline reuse of a pass that entered online', async () => {
    mockPut.mockResolvedValue({ data: {} });
    expect(await checkIn()).toEqual({ outcome: 'ENTERED' });
    expect(await checkIn({ isOnline: false })).toEqual({ outcome: 'REFUSED', reason: 'This pass has already been used.' });
  });

  it('lets only one of two simultaneous taps through', async () => {
    const results = await Promise.all([checkIn({ isOnline: false }), checkIn({ isOnline: false })]);
    expect(results.map((r) => r.outcome).sort()).toEqual(['QUEUED', 'REFUSED']);
    expect(await queued()).toBe(1);
  });

  it.each([
    ['already inside', { status: 'CHECKED_IN' }, 'This visitor is already inside.'],
    ['not approved', { status: 'PENDING' }, 'Pass is not approved for entry.'],
    ['expired an hour ago in IST', { validUntil: '2026-12-20T09:00:00' }, 'Pass has expired.'],
    ['not valid for another hour', { validFrom: '2026-12-20T11:00:00' }, 'Pass is not valid yet.'],
    ['expired, with a UTC time', { validUntil: '2026-12-20T04:00:00Z' }, 'Pass has expired.'],
    ['carrying an unreadable date', { validUntil: 'tomorrow' }, 'Pass has expired.'],
  ])('refuses a pass that is %s', async (_name, entry, reason) => {
    cacheRoster(entry);
    expect(await checkIn({ isOnline: false })).toEqual({ outcome: 'REFUSED', reason });
    expect(await queued()).toBe(0);
  });

  it('accepts a pass with no dates', async () => {
    cacheRoster({ validFrom: undefined, validUntil: undefined });
    expect((await checkIn({ isOnline: false })).outcome).toBe('QUEUED');
  });

  it('refuses a roster from another community', async () => {
    cacheRoster({}, { communityId: 2 });
    expect((await checkIn({ isOnline: false })).outcome).toBe('REFUSED');
  });

  it('allows repeat use of a pass that is not single use', async () => {
    cacheRoster({ entityType: 'DIGITAL_PASS', status: 'ACTIVE', singleUse: false });
    await checkIn({ isOnline: false });
    dateNow.mockReturnValue(NOW + 60_000);
    expect((await checkIn({ isOnline: false })).outcome).toBe('QUEUED');
  });

  it('never blocks an exit because the pass is used or expired', async () => {
    cacheRoster({ status: 'CHECKED_IN', validUntil: '2026-12-20T09:30:00' });
    const exit = await offlineGateEngine.approveEntryOffline({
      identity, passCode: 'VP-7', passNonce: 'exit-1', direction: 'CHECK_OUT',
    });
    expect(exit.approved).toBe(true);
  });
});
