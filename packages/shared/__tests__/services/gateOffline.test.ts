import { AxiosError, type AxiosResponse } from 'axios';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/apiClient';
import { backgroundSync } from '@/services/backgroundSync';
import { checkInAtGate, checkOutAtGate } from '@/services/gateCheckIn';
import { findGatePass, loadGateVisitors } from '@/services/gateVisitors';
import { hmacSha256Hex, offlineGateEngine, type SignedGateRosterBundle, type SignedPreAuthEntry } from '@/services/offlineGateEngine';
import { requestQueue } from '@/services/requestQueue';

const mockStore = new Map<string, string>();
const mockSecure = new Map<string, string>();

jest.mock('@/services/storageAdapter', () => ({
  durableStorageAdapter: {
    getItem: (k: string) => Promise.resolve(mockStore.get(k) ?? null),
    setItem: (k: string, v: string) => { mockStore.set(k, v); return Promise.resolve(); },
    removeItem: (k: string) => { mockStore.delete(k); return Promise.resolve(); },
    isMmkvActive: () => false,
  },
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: () => Promise.resolve({ isConnected: true, isInternetReachable: true }), addEventListener: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: (k: string) => Promise.resolve(mockSecure.get(k) ?? null),
  setItemAsync: (k: string, v: string) => { mockSecure.set(k, v); return Promise.resolve(); },
  deleteItemAsync: (k: string) => { mockSecure.delete(k); return Promise.resolve(); },
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: {} }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: { getState: jest.fn() } }));

const NOW = Date.parse('2026-12-20T10:00:00+05:30');
const HOUR = 3600_000;
const SECRET = 'a'.repeat(64);
const identity = { userId: 55, communityId: 1 };
const ravi = { id: 7, passCode: 'VP-7' };

const mockGet = jest.spyOn(api, 'get');
const mockPut = jest.spyOn(api, 'put');
const mockPost = jest.spyOn(api, 'post');
let dateNow: jest.SpyInstance;

function cacheRoster(entries: Partial<SignedPreAuthEntry>[] = [{}], bundle: Partial<SignedGateRosterBundle> = {}) {
  const full = entries.map((entry): SignedPreAuthEntry => ({
    entityType: 'VISITOR_PASS', entityId: 7, passCode: 'VP-7', subjectName: 'Ravi', status: 'APPROVED',
    validFrom: '2026-12-20T09:00:00', validUntil: '2026-12-20T20:00:00', singleUse: true, ...entry,
  }));
  const b = {
    communityId: 1, deviceId: 'tablet-1', gateName: 'North Gate', gateAssigned: true, signingSecret: SECRET, rosterVersion: 1,
    serverEpochMs: NOW, expiresAtEpochMs: NOW + 4 * HOUR, signatureVersion: 2, entries: full,
    revokedPassCodes: [], localSyncedAtMs: NOW, ...bundle,
  };
  const signedEntries = full.map((e) =>
    [e.entityType, e.entityId, e.passCode, e.subjectName, '', '', e.status, e.validFrom ?? '', e.validUntil ?? '', e.singleUse ? '1' : '0'].join('~'));
  const signed = `${b.communityId}|${b.deviceId}|${b.rosterVersion}|${b.serverEpochMs}|${signedEntries.join(';')}|${b.revokedPassCodes.join(',')}`;
  mockStore.set('@mana/gate_signed_roster_v1', JSON.stringify({ ...b, bundleSignature: hmacSha256Hex(SECRET, signed) }));
}

const lostConnection = () => new AxiosError('Network Error', 'ERR_NETWORK');
const refusal = (status: number, message: string) =>
  new AxiosError('failed', 'ERR_BAD_RESPONSE', undefined, undefined, { status, data: { message } } as AxiosResponse);
const later = (ms: number) => dateNow.mockReturnValue(NOW + ms);
const queued = async () => (await requestQueue.getAll()).map((item) => item.operation as Extract<typeof item.operation, { localSeq: number }>);
const offline = { pass: ravi, isOnline: false, identity };
const online = { pass: ravi, isOnline: true, identity };

beforeEach(() => {
  mockStore.clear();
  mockSecure.clear();
  [mockGet, mockPut, mockPost].forEach((mock) => mock.mockReset());
  dateNow = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  (useAuth.getState as jest.Mock).mockReturnValue({ user: { id: 55, communityId: 1 } });
  cacheRoster();
});
afterEach(() => dateNow.mockRestore());

describe('offline entry time', () => {
  it('is the Indian time the server expects, not UTC', async () => {
    await checkInAtGate(offline);
    expect((await queued())[0].occurredAt).toBe('2026-12-20T10:00:00');
  });

  it('keeps the right date just after midnight', async () => {
    const midnight = Date.parse('2026-12-21T00:10:00+05:30');
    cacheRoster([{ validUntil: undefined }], { serverEpochMs: midnight, expiresAtEpochMs: midnight + HOUR, localSyncedAtMs: midnight });
    dateNow.mockReturnValue(midnight);
    await checkInAtGate(offline);
    expect((await queued())[0].occurredAt).toBe('2026-12-21T00:10:00');
  });
});

describe('checkOutAtGate', () => {
  it('saves an exit seconds after an offline entry, in order', async () => {
    await checkInAtGate(offline);
    expect(await checkOutAtGate(offline)).toEqual({ outcome: 'QUEUED' });
    expect((await queued()).map((op) => op.direction)).toEqual(['CHECK_IN', 'CHECK_OUT']);
  });

  it('uses the server when it can be reached, and keeps its refusal', async () => {
    mockPut.mockResolvedValueOnce({ data: {} });
    expect(await checkOutAtGate(online)).toEqual({ outcome: 'LEFT' });
    mockPut.mockRejectedValueOnce(refusal(409, 'Visitor has not checked in.'));
    expect(await checkOutAtGate(online)).toEqual({ outcome: 'REFUSED', reason: 'Visitor has not checked in.' });
    expect(await queued()).toEqual([]);
  });

  it('saves the exit when the connection drops', async () => {
    mockPut.mockRejectedValue(lostConnection());
    expect(await checkOutAtGate(online)).toEqual({ outcome: 'QUEUED' });
  });

  it('queues behind an entry the server has not received, even when online', async () => {
    await checkInAtGate(offline);
    expect(await checkOutAtGate(online)).toEqual({ outcome: 'QUEUED' });
    expect(mockPut).not.toHaveBeenCalled();
  });

  it.each([
    ['the pass list has expired', [{ status: 'CHECKED_IN' }], { expiresAtEpochMs: NOW - 1 }],
    ['the pass is not on the list', [], {}],
    ['the pass was revoked while the visitor was inside', [], { revokedPassCodes: ['VP-7'] }],
  ])('still lets a visitor leave when %s', async (_name, entries, bundle) => {
    cacheRoster(entries, bundle);
    expect(await checkOutAtGate(offline)).toEqual({ outcome: 'QUEUED' });
  });

  it('records only one exit', async () => {
    await checkOutAtGate(offline);
    later(5 * 60_000);
    expect(await checkOutAtGate(offline)).toEqual({ outcome: 'REFUSED', reason: 'This visitor has already left.' });
  });
});

describe('findGatePass', () => {
  it('finds a pass on the saved list when the connection drops', async () => {
    mockGet.mockRejectedValue(lostConnection());
    expect(await findGatePass('VP-7', 1, true)).toMatchObject({ id: 7, visitorName: 'Ravi', status: 'APPROVED' });
  });

  it('keeps the server saying no', async () => {
    mockGet.mockRejectedValue(refusal(400, 'No pass found'));
    await expect(findGatePass('VP-7', 1, true)).rejects.toThrow('No pass found');
  });

  it('shows what this tablet did since the list was saved', async () => {
    later(60_000);
    await checkInAtGate(offline);
    expect(await findGatePass('VP-7', 1, false)).toMatchObject({ status: 'CHECKED_IN', waitingToSend: true });
    later(120_000);
    await checkOutAtGate(offline);
    expect(await findGatePass('VP-7', 1, false)).toMatchObject({ status: 'CHECKED_OUT', waitingToSend: true });
  });

  it('does not offer re-entry after an online entry the saved list has not seen', async () => {
    later(60_000);
    mockPut.mockResolvedValue({ data: {} });
    await checkInAtGate(online);
    expect(await findGatePass('VP-7', 1, false)).toMatchObject({ status: 'CHECKED_IN', waitingToSend: false });
  });

  it.each([
    ['overdue', [{ validUntil: '2026-12-20T09:30:00' }], 'EXPIRED'],
    ['inside past its time', [{ status: 'CHECKED_IN', validUntil: '2026-12-20T09:30:00' }], 'CHECKED_IN'],
  ])('shows a pass that is %s', async (_name, entries, status) => {
    cacheRoster(entries);
    expect((await findGatePass('VP-7', 1, false)).status).toBe(status);
  });

  it.each([
    ['revoked', [], { revokedPassCodes: ['VP-7'] }, 1, 'revoked'],
    ['unknown', [], {}, 1, 'not on the list'],
    ['a digital pass, which this screen cannot look up online either', [{ entityType: 'DIGITAL_PASS' as const }], {}, 1, 'not on the list'],
    ['from another community', [{}], {}, 2, 'different community'],
  ])('rejects a pass that is %s', async (_name, entries, bundle, communityId, reason) => {
    cacheRoster(entries, bundle);
    await expect(findGatePass('VP-7', communityId, false)).rejects.toThrow(reason);
  });
});

describe('loadGateVisitors', () => {
  const today = [{ ...ravi, visitorName: 'Ravi', purpose: 'Guest', passType: 'GUEST', status: 'APPROVED', visitorPhoto: 'data:big' }];

  it('keeps showing the last list, with its time, when the connection drops', async () => {
    mockGet.mockResolvedValueOnce({ data: today });
    expect((await loadGateVisitors(1, true)).savedAt).toBeNull();
    later(60_000);
    await checkInAtGate(offline);
    mockGet.mockRejectedValue(lostConnection());
    const list = await loadGateVisitors(1, true);
    expect(list.savedAt).toBe(NOW);
    expect(list.visitors).toEqual([expect.objectContaining({ id: 7, status: 'CHECKED_IN', waitingToSend: true })]);
    expect(list.visitors[0].visitorPhoto).toBeUndefined();
  });

  it('does not let a fresh server list hide an entry that is still unsent', async () => {
    await checkInAtGate(offline);
    later(60_000);
    mockGet.mockResolvedValue({ data: today });
    expect((await loadGateVisitors(1, true)).visitors[0]).toMatchObject({ status: 'CHECKED_IN', waitingToSend: true });
  });

  it('trusts the server again once nothing is unsent', async () => {
    mockPut.mockResolvedValue({ data: {} });
    await checkInAtGate(online);
    later(60_000);
    mockGet.mockResolvedValue({ data: [{ ...today[0], status: 'CHECKED_OUT' }] });
    expect((await loadGateVisitors(1, true)).visitors[0].status).toBe('CHECKED_OUT');
  });

  it('falls back to the signed pass list on a tablet that never opened this screen', async () => {
    cacheRoster([{}, { entityId: 8, passCode: 'VP-8', validUntil: '2026-12-20T09:30:00' }]);
    expect((await loadGateVisitors(1, false)).visitors.map((v) => v.id)).toEqual([7]);
  });

  it('never shows another community its list', async () => {
    mockGet.mockResolvedValueOnce({ data: today });
    await loadGateVisitors(1, true);
    expect((await loadGateVisitors(2, false)).visitors).toEqual([]);
  });
});

describe('sending saved entries', () => {
  const answer = (status: string) => (_url: string, body: unknown) => {
    const { mutations } = body as { mutations?: { clientMutationId: string }[] };
    return Promise.resolve({ data: { acks: (mutations ?? []).map((m) => ({ clientMutationId: m.clientMutationId, status })) } });
  };

  it('keeps trying through a long outage instead of giving up', async () => {
    await checkInAtGate(offline);
    mockPost.mockRejectedValue(refusal(503, 'down'));
    for (let i = 0; i < 8; i++) await backgroundSync.run();
    expect((await requestQueue.getAll()).map((item) => item.status)).toEqual(['PENDING']);

    mockPost.mockImplementation(answer('APPLIED') as never);
    await backgroundSync.run();
    expect(await requestQueue.getAll()).toEqual([]);
  });

  it('keeps an entry the server did not answer for', async () => {
    await checkInAtGate(offline);
    mockPost.mockResolvedValue({ data: { acks: [] } });
    await backgroundSync.run();
    expect(await requestQueue.getAll()).toHaveLength(1);
  });

  it('sends an exit saved while a sync was already running', async () => {
    await checkInAtGate(offline);
    const sent: string[][] = [];
    let exit: Promise<unknown> | undefined;
    mockPost.mockImplementation(((url: string, body: { mutations?: { payloadJson: string }[] }) => {
      if (url === '/v1/sync/push') {
        sent.push((body.mutations ?? []).map((m) => JSON.parse(m.payloadJson).action));
        exit ??= checkOutAtGate(offline).then(() => backgroundSync.run());
      }
      return exit!.then(() => answer('APPLIED')(url, body));
    }) as never);
    await backgroundSync.run();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sent).toEqual([['CHECK_IN'], ['CHECK_OUT']]);
    expect(await requestQueue.getAll()).toEqual([]);
  });
});

describe('server reachability', () => {
  it('is false when the network is up but the server is not answering', async () => {
    const changed = jest.fn();
    const stop = offlineGateEngine.onRosterChange(changed);
    mockPost.mockRejectedValueOnce(lostConnection());
    await expect(offlineGateEngine.registerAndRefreshRoster()).rejects.toThrow();
    expect(offlineGateEngine.serverReachable).toBe(false);
    mockPost.mockResolvedValueOnce({ data: { signingSecret: SECRET } });
    await offlineGateEngine.registerAndRefreshRoster();
    expect(offlineGateEngine.serverReachable).toBe(true);
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe('the signing key', () => {
  const saved = () => mockStore.get('@mana/gate_signed_roster_v1') ?? '';

  it('is moved out of a pass list saved by an older version, which keeps working', async () => {
    expect(saved()).toContain(SECRET);
    expect(await checkInAtGate(offline)).toEqual({ outcome: 'QUEUED' });
    expect(saved()).not.toContain(SECRET);
    expect([...mockSecure.values()]).toEqual([SECRET]);
    expect(await checkOutAtGate(offline)).toEqual({ outcome: 'QUEUED' });
  });

  it('is never saved with a new pass list', async () => {
    mockPost.mockResolvedValueOnce({ data: JSON.parse(saved()) });
    mockStore.clear();
    await offlineGateEngine.registerAndRefreshRoster();
    expect(saved()).toContain('VP-7');
    expect([...mockStore.values()].join()).not.toContain(SECRET);
    expect(await checkInAtGate(offline)).toEqual({ outcome: 'QUEUED' });
  });

  it('refuses entry if it is missing', async () => {
    await offlineGateEngine.getCachedRoster();
    mockSecure.clear();
    expect((await checkInAtGate(offline)).outcome).toBe('REFUSED');
  });
});

describe('a blocked tablet', () => {
  it('loses its saved visitors and key, but keeps unsent entries for review', async () => {
    mockGet.mockResolvedValueOnce({ data: [{ ...ravi, visitorName: 'Ravi' }] });
    await loadGateVisitors(1, true);
    await checkInAtGate(offline);
    mockPost.mockRejectedValueOnce(refusal(423, 'This tablet has been blocked.'));
    await expect(offlineGateEngine.registerAndRefreshRoster()).rejects.toThrow();

    expect(offlineGateEngine.blocked).toBe(true);
    expect(offlineGateEngine.serverReachable).toBe(true);
    expect(mockSecure.size).toBe(0);
    expect([...mockStore.values()].join()).not.toContain('Ravi');
    await expect(findGatePass('VP-7', 1, false)).rejects.toThrow();
    expect((await loadGateVisitors(1, true)).visitors).toEqual([]);
    expect(await queued()).toHaveLength(1);
  });

  it('works again once unblocked', async () => {
    const roster = JSON.parse(mockStore.get('@mana/gate_signed_roster_v1')!);
    mockPost.mockResolvedValueOnce({ data: roster });
    await offlineGateEngine.registerAndRefreshRoster();
    expect(offlineGateEngine.blocked).toBe(false);
    expect(await checkInAtGate(offline)).toEqual({ outcome: 'QUEUED' });
  });
});

it('reads roster times that carry their own zone', async () => {
  cacheRoster([{ validFrom: '2026-12-20T09:00+05:30', validUntil: '2026-12-20T09:30:00.123456+05:30' }]);
  expect((await findGatePass('VP-7', 1, false)).status).toBe('EXPIRED');
});

it('passes a scanned group invite through without treating it as a visitor', async () => {
  mockGet.mockResolvedValue({ data: { id: null, groupInvite: true, passCode: 'GRP-1', status: 'APPROVED' } });
  expect(await findGatePass('GRP-1', 1, true)).toMatchObject({ groupInvite: true, passCode: 'GRP-1' });
});

it('finds today’s cached visitors by phone number while offline', async () => {
  mockGet.mockResolvedValueOnce({
    data: [{ ...ravi, visitorName: 'Ravi', visitorPhone: '+91 98765-43210', purpose: 'Guest', passType: 'GUEST', status: 'APPROVED' }],
  });
  await loadGateVisitors(1, true);
  expect(await findGatePass('9876543210', 1, false)).toMatchObject({ id: 7, passCode: 'VP-7', visitorName: 'Ravi' });
});

it('scopes offline queue items by appId and workspaceId', async () => {
  const gateOp = await requestQueue.enqueueGuardOperation(
    { type: 'VISITOR_DENY', passId: 11, passCode: 'VP-11' },
    { userId: 55, communityId: 1, appId: 'gate', workspaceId: 'north-gate' },
  );
  const partnerOp = await requestQueue.enqueueGuardOperation(
    { type: 'VISITOR_DENY', passId: 12, passCode: 'VP-12' },
    { userId: 55, communityId: 1, appId: 'partner', workspaceId: 'vendor-9' },
  );

  const drained: string[] = [];
  const communityDrain = await requestQueue.processQueue({ userId: 55, communityId: 1, appId: 'community' }, async (req) => {
    drained.push(req.id);
  });
  expect(communityDrain.processed).toBe(0);

  const wrongGateDrain = await requestQueue.processQueue(
    { userId: 55, communityId: 1, appId: 'gate', workspaceId: 'south-gate' },
    async (req) => { drained.push(req.id); },
  );
  expect(wrongGateDrain.processed).toBe(0);

  const rightGateDrain = await requestQueue.processQueue(
    { userId: 55, communityId: 1, appId: 'gate', workspaceId: 'north-gate' },
    async (req) => { drained.push(req.id); },
  );
  expect(rightGateDrain.succeeded).toBe(1);
  expect(drained).toEqual([gateOp.id]);
  expect((await requestQueue.getAll()).map((r) => r.id)).toEqual([partnerOp.id]);
});

describe('offline visitor photos', () => {
  const answer = (status: string) => (_url: string, body: unknown) => {
    const { mutations } = body as { mutations?: { clientMutationId: string }[] };
    return Promise.resolve({ data: { acks: (mutations ?? []).map((m) => ({ clientMutationId: m.clientMutationId, status })) } });
  };

  it('saves the photo on the tablet when offline and uploads it after the check-in syncs', async () => {
    expect(await checkInAtGate({ ...offline, photo: 'data:image/jpeg;base64,abc123' })).toEqual({ outcome: 'QUEUED' });
    const all = await requestQueue.getAll();
    expect(all.map((item) => item.operation.type)).toEqual(['GATE_VISITOR_CHECK_IN', 'VISITOR_PHOTO']);
    const photoOp = all[1].operation as Extract<typeof all[1]['operation'], { type: 'VISITOR_PHOTO' }>;
    expect(mockStore.get(photoOp.photoKey)).toBe('data:image/jpeg;base64,abc123');

    mockPost.mockImplementation(answer('APPLIED') as never);
    mockPut.mockResolvedValueOnce({ data: { id: 7 } });
    await backgroundSync.run();

    expect(mockPut).toHaveBeenCalledWith(
      '/visitors/7/photo',
      { photoUrl: 'data:image/jpeg;base64,abc123' },
      expect.objectContaining({ headers: { 'Idempotency-Key': all[1].id } }),
    );
    expect(mockStore.has(photoOp.photoKey)).toBe(false);
    expect(await requestQueue.getAll()).toEqual([]);
  });

  it('saves the photo when an online check-in drops the connection', async () => {
    mockPut.mockRejectedValueOnce(lostConnection());
    expect(await checkInAtGate({ ...online, photo: 'data:image/jpeg;base64,drop' })).toEqual({ outcome: 'QUEUED' });
    const types = (await requestQueue.getAll()).map((item) => item.operation.type);
    expect(types).toEqual(['GATE_VISITOR_CHECK_IN', 'VISITOR_PHOTO']);
  });

  it('keeps the photo queued without uploading if the check-in batch fails', async () => {
    await checkInAtGate({ ...offline, photo: 'data:image/jpeg;base64,wait' });
    mockPost.mockRejectedValue(refusal(503, 'down'));
    await backgroundSync.run();

    expect(mockPut).not.toHaveBeenCalled();
    expect((await requestQueue.getAll()).map((item) => item.operation.type)).toEqual([
      'GATE_VISITOR_CHECK_IN',
      'VISITOR_PHOTO',
    ]);
  });

  it('discards a queued photo if the check-in itself is rejected as a replay', async () => {
    await checkInAtGate({ ...offline, photo: 'data:image/jpeg;base64,replay' });
    const photoOp = (await requestQueue.getAll())[1].operation as { photoKey: string };
    mockPost.mockImplementation(answer('REJECTED_REPLAY') as never);
    await backgroundSync.run();

    expect(mockPut).not.toHaveBeenCalled();
    expect(mockStore.has(photoOp.photoKey)).toBe(false);
    expect(await requestQueue.getAll()).toEqual([]);
  });

  it('does not save a photo when the offline check-in is refused', async () => {
    cacheRoster([{ status: 'CHECKED_IN' }]);
    expect((await checkInAtGate({ ...offline, photo: 'data:image/jpeg;base64,no' })).outcome).toBe('REFUSED');
    expect(await requestQueue.getAll()).toEqual([]);
  });
});
