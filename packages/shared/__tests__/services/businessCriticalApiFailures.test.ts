import api from '@/services/apiClient';
import { authService } from '@/services/authService';
import { eventService } from '@/services/eventService';
import { notificationService } from '@/services/notificationService';
import { vendorCommerceService } from '@/services/vendorCommerceService';
import { visitorApprovalService } from '@/services/visitorApprovalService';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: {
    warn: jest.fn(),
    info: jest.fn(),
    security: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

describe('business-critical API failures never become fake success or empty data', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps failed event registration and cancellation as failures', async () => {
    const backendError = new Error('Events API unavailable');
    const postSpy = jest.spyOn(api, 'post').mockRejectedValueOnce(backendError);
    const deleteSpy = jest.spyOn(api, 'delete').mockRejectedValueOnce(backendError);

    await expect(eventService.register(42)).rejects.toBe(backendError);
    await expect(eventService.unregister(42)).rejects.toBe(backendError);
    expect(postSpy).toHaveBeenCalledWith('/events/42/register', {});
    expect(deleteSpy).toHaveBeenCalledWith('/events/42/register');
  });

  it('does not turn a failed community join into a profile-only update', async () => {
    const backendError = new Error('Community join unavailable');
    jest.spyOn(api, 'get').mockResolvedValueOnce({ data: { id: 7 } } as any);
    const postSpy = jest.spyOn(api, 'post').mockRejectedValueOnce(backendError);
    const putSpy = jest.spyOn(api, 'put');

    // The failure reaches the screen (as a readable message); nothing is saved in its place.
    await expect(authService.joinCommunity({ inviteCode: 'JOIN7', flatNo: 'A-2' })).rejects.toThrow('Your request was not sent.');
    expect(postSpy).toHaveBeenCalledWith('/communities/join', expect.objectContaining({ inviteCode: 'JOIN7' }));
    expect(putSpy).not.toHaveBeenCalled();
  });

  it('surfaces visitor approval and notification read failures', async () => {
    const backendError = new Error('Service unavailable');
    jest.spyOn(api, 'get').mockRejectedValue(backendError);

    await expect(visitorApprovalService.getPendingApprovals()).rejects.toBe(backendError);
    await expect(visitorApprovalService.pollApprovalStatus(9)).rejects.toBe(backendError);
    await expect(notificationService.getAll()).rejects.toBe(backendError);
    await expect(notificationService.getUnreadCount()).rejects.toBe(backendError);
  });

  it('does not substitute sample vendor catalog data when the API is unavailable', async () => {
    const backendError = new Error('Vendor API unavailable');
    jest.spyOn(api, 'get').mockRejectedValueOnce(backendError);
    jest.spyOn(api, 'post').mockRejectedValueOnce(backendError);

    await expect(vendorCommerceService.getProducts()).rejects.toBe(backendError);
    await expect(vendorCommerceService.createProduct({ name: 'Test product' })).rejects.toBe(backendError);
  });
});
