// The Privacy screens call the server's real addresses and read the reply body.
jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

import apiClient from '@/services/apiClient';
import { privacyService } from '@/services/privacyService';

const api = apiClient as unknown as Record<'get' | 'post' | 'put' | 'delete', jest.Mock>;

beforeEach(() => jest.clearAllMocks());

describe('privacyService', () => {
  it('reads data-rights requests and maps them for the screen', async () => {
    api.get.mockResolvedValue({ data: [{ id: 3, rightType: 'ACCESS', status: 'ACKNOWLEDGED', description: 'copy please', adminNotes: 'On it', createdAt: '2026-12-01T10:00:00', dueBy: '2026-12-31T10:00:00' }] });
    const [r] = await privacyService.getRightsRequests();
    expect(api.get).toHaveBeenCalledWith('/privacy/data-rights');
    expect(r).toMatchObject({ id: 3, requestType: 'ACCESS', status: 'ACKNOWLEDGED', details: 'copy please', response: 'On it', dueDate: '2026-12-31T10:00:00' });
  });

  it('submits a request with the field names the server expects', async () => {
    api.post.mockResolvedValue({ data: { id: 4, status: 'PENDING', rightType: 'ERASURE', dueBy: '2027-01-20T00:00:00' } });
    const r = await privacyService.submitRightsRequest('ERASURE', 'remove my flat history');
    expect(api.post).toHaveBeenCalledWith('/privacy/data-rights', { rightType: 'ERASURE', description: 'remove my flat history' });
    expect(r).toMatchObject({ id: 4, requestType: 'ERASURE', status: 'PENDING', details: 'remove my flat history' });
  });

  it('uses the real deletion, export, settings and health-log addresses and returns the body', async () => {
    api.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('/my-data') ? { profile: {} } : url.endsWith('/settings') ? { showPhone: false } : [] }));
    api.post.mockResolvedValue({ data: { id: 9, status: 'PENDING' } });
    expect(await privacyService.getDeletionStatus()).toEqual([]);
    expect(await privacyService.exportMyData()).toEqual({ profile: {} });
    expect(await privacyService.getSettings()).toEqual({ showPhone: false });
    expect(await privacyService.getHealthAccessLog()).toEqual([]);
    expect(await privacyService.requestDeletion('moving out')).toEqual({ id: 9, status: 'PENDING' });
    await privacyService.cancelDeletion(9);
    expect(api.get.mock.calls.map((c) => c[0])).toEqual([
      '/privacy/deletion-request/status', '/privacy/my-data', '/privacy/settings', '/privacy/health-access-log',
    ]);
    expect(api.post).toHaveBeenCalledWith('/privacy/deletion-request', { reason: 'moving out' });
    expect(api.post).toHaveBeenCalledWith('/privacy/deletion-request/cancel', { requestId: 9 });
  });
});
