import api from '@/services/apiClient';
import { gateHeaders, getGateTablet } from '@/services/gateIdentity';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import { visitorApprovalService } from '@/services/visitorApprovalService';
import { visitorService } from '@/services/visitorService';

const mockStore = new Map<string, string>();
const put = jest.spyOn(api, 'put');
const post = jest.spyOn(api, 'post');

jest.mock('@/services/storageAdapter', () => ({
  durableStorageAdapter: {
    getItem: (k: string) => Promise.resolve(mockStore.get(k) ?? null),
    setItem: (k: string, v: string) => { mockStore.set(k, v); return Promise.resolve(); },
    removeItem: (k: string) => { mockStore.delete(k); return Promise.resolve(); },
    isMmkvActive: () => false,
  },
}));
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (k: string) => store.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => { store.set(k, v); },
    deleteItemAsync: async (k: string) => { store.delete(k); },
  };
});
jest.mock('expo-constants', () => ({ __esModule: true, default: {} }));

const DEVICE = { headers: { 'X-Gate-Device': 'tablet-b' } };

describe('gate identity', () => {
  beforeEach(() => {
    mockStore.clear();
    put.mockReset().mockResolvedValue({ data: { id: 7 } });
    post.mockReset().mockResolvedValue({ data: { id: 7 } });
  });

  it('sends nothing from a phone that is not a gate tablet, and does not turn it into one', async () => {
    expect(await gateHeaders()).toEqual({});
    expect(mockStore.size).toBe(0);
  });

  it('identifies the tablet on every entry, exit and walk-in instead of naming a gate', async () => {
    mockStore.set('@mana/gate_device_id_v1', 'tablet-b');
    await visitorService.checkIn(7);
    await visitorService.checkOut(7);
    await visitorService.checkInByCode('VP-7');
    await visitorApprovalService.createWalkInRequest({ visitorName: 'Ravi', purpose: 'Guest', passType: 'GUEST', flatNumber: 'A-1' });

    for (const call of put.mock.calls) {
      expect(call[2]).toEqual(DEVICE);
    }
    expect(put).toHaveBeenCalledTimes(3);
    expect(post.mock.calls[0][2]).toEqual({ headers: expect.objectContaining(DEVICE.headers) });
    expect(JSON.stringify([...put.mock.calls, ...post.mock.calls])).not.toContain('gate"');
  });

  it('shows the gate the server assigned, only for the same community', async () => {
    mockStore.set('@mana/gate_device_id_v1', 'tablet-b');
    post.mockResolvedValue({ data: { communityId: 1, deviceId: 'tablet-b', gateName: 'North Gate', gateAssigned: true, entries: [], revokedPassCodes: [] } });
    const changed = jest.fn();
    const unsubscribe = offlineGateEngine.onRosterChange(changed);
    await offlineGateEngine.registerAndRefreshRoster();
    unsubscribe();

    expect(changed).toHaveBeenCalledTimes(1);
    expect(await getGateTablet(1)).toEqual({ deviceId: 'tablet-b', gateName: 'North Gate' });
    expect((await getGateTablet(2)).gateName).toBeNull();
  });

  it('shows no gate until one is assigned', async () => {
    post.mockResolvedValue({ data: { communityId: 1, gateName: 'Unassigned tablet', gateAssigned: false, entries: [], revokedPassCodes: [] } });
    await offlineGateEngine.registerAndRefreshRoster();
    expect((await getGateTablet(1)).gateName).toBeNull();
  });
});
