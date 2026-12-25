jest.mock('axios', () => ({ __esModule: true, default: { delete: jest.fn(async () => ({})), post: jest.fn(async () => ({})) } }));
const TOKEN = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { defaults: { baseURL: 'https://server.test/api' } },
  tokenStore: {
    getPushToken: async () => 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]', getRefresh: async () => 'refresh', getAccess: async () => 'access',
    clearAll: async () => {},
  },
}));

import axios from 'axios';
import { authService } from '@/services/authService';
import { chatDeviceId } from '@/utils/chatDevice';

describe('chat notifications on this phone', () => {
  it('stop at sign-out', async () => {
    await authService.logout();
    const url = `https://server.test/api/comm/devices/${chatDeviceId(TOKEN)}`;
    const call = (axios.delete as jest.Mock).mock.calls.find(([called]) => called === url);
    expect(call?.[1].headers).toEqual({ Authorization: 'Bearer access' });
  });

  it('are registered separately for every phone and app, without exposing the token', () => {
    const other = TOKEN.replace('aaa]', 'aab]');
    expect(chatDeviceId(TOKEN)).toBe(chatDeviceId(TOKEN));
    expect(chatDeviceId(other)).not.toBe(chatDeviceId(TOKEN));
    expect(chatDeviceId(TOKEN)).toMatch(/^push_[0-9a-f]{16}$/);
  });
});
