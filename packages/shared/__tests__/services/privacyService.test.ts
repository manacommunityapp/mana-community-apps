jest.mock('@/services/apiClient', () => {
  const client = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: client, apiClient: client };
});

import api from '@/services/apiClient';
import { healthcareOpsService } from '@/services/healthcareOpsService';
import { privacyService } from '@/services/privacyService';

const mocked = api as jest.Mocked<typeof api>;

describe('privacy', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    [mocked.get, mocked.post, mocked.put, mocked.delete].forEach(fn => (fn as jest.Mock).mockResolvedValue({ data: [] }));
  });

  it('reads consents from the catalog the backend sends', async () => {
    mocked.get.mockResolvedValue({
      data: [
        { id: 'ESSENTIAL', title: 'Essential', description: 'd', required: true, granted: true, updatedAt: null },
        { id: 'HEALTH_RECORDS', title: 'Health Records', description: 'd', required: false, granted: false, updatedAt: '2026-12-19T10:00:00' },
      ],
    } as any);
    const rows = await privacyService.getConsents();
    expect(rows.map(r => [r.purposeCode, r.action, r.isMandatory, r.updatedAt])).toEqual([
      ['ESSENTIAL', 'GRANTED', true, undefined],
      ['HEALTH_RECORDS', 'REVOKED', false, '2026-12-19T10:00:00'],
    ]);
  });

  it('calls the routes the backend serves', async () => {
    await privacyService.grantConsent('HEALTH_RECORDS');
    await privacyService.revokeConsent('HEALTH_RECORDS');
    await privacyService.submitRightsRequest('ACCESS', 'please');
    await privacyService.requestDeletion('leaving');
    await privacyService.cancelDeletion(4);
    await privacyService.exportMyData();
    await privacyService.getDeletionStatus();
    await privacyService.getHealthAccessLog();
    expect(mocked.post.mock.calls).toEqual([
      ['/privacy/consents', { purpose: 'HEALTH_RECORDS', granted: true, collectionPoint: 'MOBILE' }],
      ['/privacy/data-rights', { rightType: 'ACCESS', description: 'please' }],
      ['/privacy/deletion-request', { reason: 'leaving' }],
      ['/privacy/deletion-request/cancel', { requestId: 4 }],
    ]);
    expect(mocked.delete).toHaveBeenCalledWith('/privacy/consents/HEALTH_RECORDS');
    expect(mocked.get.mock.calls.map(call => call[0])).toEqual([
      '/privacy/my-data', '/privacy/deletion-request/status', '/privacy/health-access-log',
    ]);
  });

  it('lists the patients who made the user a caregiver', async () => {
    mocked.get.mockResolvedValue({
      data: [{ id: 1, patientUserId: 42, patientName: 'Ravi', caregiverUserId: 5, caregiverName: 'Asha', relationship: 'Spouse',
        consentScope: 'RECEIVE_REPORTS', validFrom: '2026-12-19', revoked: false }],
    } as any);
    const [given] = await healthcareOpsService.getConsentsGivenToMe();
    expect(mocked.get).toHaveBeenCalledWith('/healthcare/caregiver-consent');
    expect(given).toMatchObject({ patientUserId: 42, patientName: 'Ravi', canViewRecords: false, canReceiveReports: true });
  });
});
