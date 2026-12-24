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
import { communityJoinService } from '@/services/communityJoinService';

describe('joining a society waits for its admin', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('sends the code and flat, and admins approve or reject with a reason', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 5, status: 'PENDING', communityName: 'Lake View' } } as never);
    const r = await communityJoinService.request({ inviteCode: ' lake22 ', flatNo: ' 302 ', block: 'B' });
    expect(post).toHaveBeenCalledWith('/communities/join', { inviteCode: 'LAKE22', flatNo: '302', block: 'B', note: undefined });
    expect(r.status).toBe('PENDING');
    await communityJoinService.approve(5);
    await communityJoinService.reject(6, 'Not our flat');
    expect(post).toHaveBeenCalledWith('/admin/join-requests/5/approve');
    expect(post).toHaveBeenCalledWith('/admin/join-requests/6/reject', { reason: 'Not our flat' });
  });

  it('shows the server reason when a request is refused', async () => {
    jest.spyOn(api, 'post').mockRejectedValue({ response: { data: { message: 'You are already a member of Lake View.' } } });
    await expect(communityJoinService.request({ inviteCode: 'LAKE22', flatNo: '1' })).rejects.toThrow('already a member');
  });
});
