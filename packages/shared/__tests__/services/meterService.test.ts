jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { meterService } from '@/services/meterService';

describe('meterService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('reads the resident\'s own meters and tolerates a bad body', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ meterId: 100 }] } as never);
    expect(await meterService.mine()).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('/meters/mine');
    get.mockResolvedValue({ data: null } as never);
    expect(await meterService.mine()).toEqual([]);
  });

  it('tops up one meter from the wallet', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { meterId: 100, balance: 380 } } as never);
    const meter = await meterService.recharge(100, 300);
    expect(post).toHaveBeenCalledWith('/meters/mine/100/recharge', { amount: 300 });
    expect(meter.balance).toBe(380);
  });
});
