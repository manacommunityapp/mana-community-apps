import api from '@/services/apiClient';
import { notificationPreferencesService } from '@/services/notificationPreferencesService';
import type { NotificationPreferenceUpdateRequest } from '@/types/api';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn() },
}));

const mockApi = api as unknown as { get: jest.Mock; put: jest.Mock };
const PATH = '/v1/me/notification-preferences';

describe('notificationPreferencesService', () => {
  beforeEach(() => jest.resetAllMocks());

  it('reads saved choices under either field name', async () => {
    mockApi.get.mockResolvedValue({ data: [
      { category: 'GATE_ACCESS', channel: 'PUSH', isEnabled: false },
      { category: 'CHAT_MESSAGE', channel: 'SMS', enabled: false },
    ] });
    const prefs = await notificationPreferencesService.getPreferences();
    expect(mockApi.get).toHaveBeenCalledWith(PATH);
    expect(prefs.map((p) => p.isEnabled)).toEqual([false, false]);
  });

  it('does not invent settings when they cannot be loaded', async () => {
    mockApi.get.mockRejectedValue(new Error('offline'));
    await expect(notificationPreferencesService.getPreferences()).rejects.toThrow('offline');
  });

  it('saves push with the category and channel the server stores, and reports refusals', async () => {
    const push: NotificationPreferenceUpdateRequest = { category: 'GATE_ACCESS', channel: 'PUSH', isEnabled: false };
    const sms: NotificationPreferenceUpdateRequest = { category: 'GATE_ACCESS', channel: 'SMS', isEnabled: true };
    mockApi.put.mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce(new Error('500'));
    expect(await notificationPreferencesService.save([push, sms])).toEqual([sms]);
    expect(mockApi.put).toHaveBeenNthCalledWith(1, PATH, push);
  });
});
