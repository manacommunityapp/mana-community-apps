jest.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store[k] ?? null),
      setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
      removeItem: jest.fn(async (k: string) => { delete store[k]; }),
      clear: () => { store = {}; },
    },
  };
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  enqueuePunch, isNetworkError, loadQueue, localDateTime, syncQueue, type SyncDeps,
} from '@/services/hrOfflinePunchQueue';

const base = { orgId: 5, communityId: 7, latitude: 17.4, longitude: 78.3, photoUri: 'file://p.jpg' };

function deps(overrides: Partial<SyncDeps> = {}): SyncDeps & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    upload: jest.fn(async () => 'media-1'),
    readBase64: jest.fn(async () => 'b64'),
    checkIn: jest.fn(async (_o, body: any) => { calls.push(`in:${body.offlinePunchId}:${body.capturedAt}`); }),
    checkOut: jest.fn(async (_o, body: any) => { calls.push(`out:${body.offlinePunchId}`); }),
    removePhoto: jest.fn(async () => undefined),
    ...overrides,
  };
}

beforeEach(() => (AsyncStorage as any).clear());

it('formats the phone time without a zone, as the server reads it', () => {
  expect(localDateTime(new Date(2026, 11, 23, 9, 5, 7))).toBe('2026-12-23T09:05:07');
});

it('tells a missing connection from a server refusal', () => {
  expect(isNetworkError({ message: 'Network Error', request: {} })).toBe(true);
  expect(isNetworkError({ response: { status: 400 } })).toBe(false);
});

it('sends saved punches oldest first with their own time and id, then forgets them', async () => {
  await enqueuePunch({ ...base, id: 'b', type: 'CLOCK_OUT', capturedAt: '2026-12-23T18:00:00' });
  await enqueuePunch({ ...base, id: 'a', type: 'CLOCK_IN', capturedAt: '2026-12-23T09:00:00' });
  const d = deps();

  const out = await syncQueue(d);

  expect(out).toEqual({ synced: 2, failed: 0, waiting: 0 });
  expect(d.calls).toEqual(['in:a:2026-12-23T09:00:00', 'out:b']);
  expect(await loadQueue()).toEqual([]);
  expect(d.removePhoto).toHaveBeenCalledTimes(2);
});

it('keeps everything while still offline', async () => {
  await enqueuePunch({ ...base, id: 'a', type: 'CLOCK_IN', capturedAt: '2026-12-23T09:00:00' });
  await enqueuePunch({ ...base, id: 'b', type: 'CLOCK_OUT', capturedAt: '2026-12-23T18:00:00' });
  const d = deps({ upload: jest.fn(async () => { throw { message: 'Network Error', request: {} }; }) });

  const out = await syncQueue(d);

  expect(out).toEqual({ synced: 0, failed: 0, waiting: 2 });
  expect((await loadQueue()).map((p) => p.status)).toEqual(['PENDING', 'PENDING']);
  expect(d.upload).toHaveBeenCalledTimes(1); // stops at the first network error
});

it('keeps a refused punch with the server reason, and does not retry it', async () => {
  await enqueuePunch({ ...base, id: 'a', type: 'CLOCK_IN', capturedAt: '2026-12-20T09:00:00' });
  const d = deps({
    checkIn: jest.fn(async () => {
      throw { response: { status: 400, data: { message: 'This offline punch is more than a day old.' } } };
    }),
  });

  expect(await syncQueue(d)).toEqual({ synced: 0, failed: 1, waiting: 0 });
  const [kept] = await loadQueue();
  expect(kept.status).toBe('FAILED');
  expect(kept.error).toContain('more than a day old');

  await syncQueue(d);
  expect(d.checkIn).toHaveBeenCalledTimes(1);
});
