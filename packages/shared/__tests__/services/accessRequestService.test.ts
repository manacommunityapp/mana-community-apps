import api from '@/services/apiClient';
import { accessNoticeRoute, accessRequestService, requestError } from '@/services/accessRequestService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

describe('access requests', () => {
  beforeEach(() => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
  });

  it('uses the server addresses', async () => {
    await accessRequestService.getRoles();
    expect(api.get).toHaveBeenLastCalledWith('/access-requests/roles');
    await accessRequestService.getMine();
    expect(api.get).toHaveBeenLastCalledWith('/access-requests/mine');
    await accessRequestService.ask('GARDENER', 'Lawn', '2027-01-31');
    expect(api.post).toHaveBeenLastCalledWith('/access-requests', { role: 'GARDENER', reason: 'Lawn', until: '2027-01-31' });
    await accessRequestService.withdraw(7);
    expect(api.post).toHaveBeenLastCalledWith('/access-requests/7/withdraw', {});
    await accessRequestService.getInSociety(1);
    expect(api.get).toHaveBeenLastCalledWith('/access-requests', { params: { open: false, page: 1, size: 25 } });
    await accessRequestService.approve(7, 'Welcome', null);
    expect(api.post).toHaveBeenLastCalledWith('/access-requests/7/approve', { note: 'Welcome', until: null, permanent: true });
    await accessRequestService.approve(7, '', '2027-01-31');
    expect(api.post).toHaveBeenLastCalledWith('/access-requests/7/approve', { note: '', until: '2027-01-31', permanent: false });
    await accessRequestService.decline(7, '');
    expect(api.post).toHaveBeenLastCalledWith('/access-requests/7/decline', { note: '' });
  });

  it('opens the right screen from a notice', () => {
    expect(accessNoticeRoute('/my-access')).toBe('/profile/my-access');
    expect(accessNoticeRoute('/admin/access-roles?show=requests')).toBe('/admin/access-requests');
    expect(accessNoticeRoute('/admin/access-roles?show=people')).toBe('/admin/temporary-roles');
    expect(accessNoticeRoute('/admin/access-roles?show=reviews')).toBe('/admin/access-reviews');
    expect(accessNoticeRoute('/admin/audit-logs')).toBeNull();
    expect(accessNoticeRoute(undefined)).toBeNull();
  });

  it('shows what the server said went wrong', () => {
    expect(requestError({ response: { data: { message: 'You already have this role.' } } })).toBe('You already have this role.');
    expect(requestError(new Error('Network Error'))).toBe('Network Error');
    expect(requestError(null)).toBe('Something went wrong. Please try again.');
  });
});
