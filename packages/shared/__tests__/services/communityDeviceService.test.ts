import * as SecureStore from 'expo-secure-store';
import api from '@/services/apiClient';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import { communityDeviceService, deviceCode, deviceMode } from '@/services/communityDeviceService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('@/services/offlineGateEngine', () => ({
  offlineGateEngine: { getOrCreateDeviceId: jest.fn() },
}));
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => { store.set(k, v); }),
    deleteItemAsync: jest.fn(async (k: string) => { store.delete(k); }),
  };
});

const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

describe('communityDeviceService', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await deviceMode.clear();
    (offlineGateEngine.getOrCreateDeviceId as jest.Mock).mockResolvedValue('gate-tablet-ab12cd34');
  });

  it('registers this tablet and keeps the secret on the device only', async () => {
    mockApi.post.mockResolvedValueOnce({
      data: { device: { id: 3, deviceId: 'gate-tablet-ab12cd34', kind: 'LOBBY_DISPLAY', label: 'Tower A lobby', status: 'PENDING' }, deviceSecret: 's3cret' },
    });

    const device = await communityDeviceService.register('LOBBY_DISPLAY', 'Tower A lobby');

    expect(mockApi.post).toHaveBeenCalledWith('/v1/devices/register', {
      deviceId: 'gate-tablet-ab12cd34', kind: 'LOBBY_DISPLAY', label: 'Tower A lobby',
    });
    expect(device.status).toBe('PENDING');
    expect(await deviceMode.get()).toEqual({
      kind: 'LOBBY_DISPLAY', deviceId: 'gate-tablet-ab12cd34', secret: 's3cret', label: 'Tower A lobby',
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalled();
  });

  it('reads the lobby feed with the device credentials, not a user session', async () => {
    await deviceMode.set({ kind: 'LOBBY_DISPLAY', deviceId: 'gate-tablet-ab12cd34', secret: 's3cret', label: 'Lobby' });
    mockApi.get.mockResolvedValueOnce({ data: { status: 'ACTIVE', label: 'Lobby', notices: null } });

    const feed = await communityDeviceService.displayFeed();

    expect(mockApi.get).toHaveBeenCalledWith('/v1/devices/display/feed', {
      headers: { 'X-Device-Id': 'gate-tablet-ab12cd34', 'X-Device-Secret': 's3cret' },
    });
    expect(feed.notices).toEqual([]);
    expect(feed.events).toEqual([]);
  });

  it('refuses device calls before the tablet is set up', async () => {
    await expect(communityDeviceService.status()).rejects.toThrow('not been set up');
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it('tells listeners when the tablet mode changes', async () => {
    const seen: (string | null)[] = [];
    const stop = deviceMode.subscribe((m) => seen.push(m?.kind ?? null));
    await deviceMode.set({ kind: 'CLUBHOUSE_COUNTER', deviceId: 'gate-tablet-ab12cd34', secret: 'x', label: 'Desk' });
    await deviceMode.clear();
    stop();
    expect(seen).toEqual(['CLUBHOUSE_COUNTER', null]);
  });

  it('uses the admin endpoints for approving, blocking, renaming and removing', async () => {
    mockApi.get.mockResolvedValueOnce({ data: [] });
    mockApi.put.mockResolvedValue({ data: {} });
    await communityDeviceService.list();
    await communityDeviceService.approve(3);
    await communityDeviceService.setBlocked(3, true);
    await communityDeviceService.rename(3, 'Front desk');
    await communityDeviceService.remove(3);
    expect(mockApi.get).toHaveBeenCalledWith('/v1/devices');
    expect(mockApi.put).toHaveBeenCalledWith('/v1/devices/3/approve', {});
    expect(mockApi.put).toHaveBeenCalledWith('/v1/devices/3/blocked', { blocked: true });
    expect(mockApi.put).toHaveBeenCalledWith('/v1/devices/3/label', { label: 'Front desk' });
    expect(mockApi.delete).toHaveBeenCalledWith('/v1/devices/3');
  });

  it('shows the last six characters as the approval code', () => {
    expect(deviceCode('gate-tablet-ab12cd34')).toBe('12CD34');
  });
});
