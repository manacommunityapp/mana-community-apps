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
import { automationService } from '@/services/automationService';

describe('society rules', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('reads the rules and saves a change for one rule', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 'VISITOR_OVERSTAY', enabled: true, editable: true, settings: { hours: 3 } }] } as never);
    const put = jest.spyOn(api, 'put').mockResolvedValue({ data: [{ id: 'VISITOR_OVERSTAY', enabled: true, settings: { hours: 2 } }] } as never);
    expect((await automationService.getRules())[0].settings.hours).toBe(3);
    const next = await automationService.updateRule('VISITOR_OVERSTAY', { hours: 2 });
    expect(put).toHaveBeenCalledWith('/automation/rules/VISITOR_OVERSTAY', { hours: 2 });
    expect(next[0].settings.hours).toBe(2);
  });

  it('shows why a change was refused', async () => {
    jest.spyOn(api, 'put').mockRejectedValue({ response: { data: { message: 'Only the society admin can change society rules.' } } });
    await expect(automationService.updateRule('DUES_REMINDER', { enabled: false })).rejects.toThrow('society admin');
  });
});
