jest.mock('@/services/apiClient', () => {
  const client = { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: client, apiClient: client };
});

import api from '@/services/apiClient';
import { healthcareOpsService } from '@/services/healthcareOpsService';
import { healthcareService, isHealthOffice } from '@/services/healthcareService';

const mocked = api as jest.Mocked<typeof api>;

describe('healthcare records', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends the fields the backend requires when granting caregiver consent', async () => {
    mocked.post.mockResolvedValue({
      data: {
        id: 7, caregiverUserId: 5, caregiverName: 'Asha', relationship: 'Spouse',
        consentScope: 'VIEW_RECORDS,RECEIVE_REPORTS', validFrom: '2026-12-19', validUntil: null, revoked: false,
      },
    } as any);

    const consent = await healthcareOpsService.grantCaregiverConsent({
      caregiverUserId: 5, caregiverName: 'Asha', relationship: 'Spouse',
      canViewRecords: true, canBookAppointments: false, canReceiveReports: true,
    });

    expect(mocked.post).toHaveBeenCalledWith('/healthcare/caregiver-consent', {
      caregiverUserId: 5, caregiverName: 'Asha', relationship: 'Spouse',
      consentScope: 'VIEW_RECORDS,RECEIVE_REPORTS',
      validFrom: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect(consent).toMatchObject({
      id: 7, caregiverName: 'Asha', canViewRecords: true, canBookAppointments: false,
      canReceiveReports: true, grantedAt: '2026-12-19', isActive: true,
    });
  });

  it('turns a stored diagnostics record into an order', async () => {
    mocked.get.mockResolvedValue({
      data: [{
        id: 1, partnerName: 'Lab', testCategory: 'Blood', slaHours: 24, breach: true,
        createdAt: '2026-12-01T00:00:00Z', reportDueAt: '2026-12-02T00:00:00Z', reportDeliveredAt: '2026-12-03T00:00:00Z',
      }],
    } as any);

    const [order] = await healthcareOpsService.getDiagnosticsOrders(42);

    expect(mocked.get).toHaveBeenCalledWith('/healthcare/diagnostics/patient/42');
    expect(order).toMatchObject({
      testNames: 'Blood', status: 'DELIVERED', slaBreached: true,
      expectedAt: '2026-12-02T00:00:00Z', completedAt: '2026-12-03T00:00:00Z',
    });
  });

  it('uses the routes the backend serves', async () => {
    mocked.get.mockResolvedValue({ data: [] } as any);
    await healthcareService.listFollowupsForPatient(42);
    await healthcareService.listReferralsForPatient(42);
    await healthcareService.listCredentials();
    expect(mocked.get.mock.calls.map(call => call[0])).toEqual([
      '/api/healthcare/followups/patient/42',
      '/api/healthcare/referrals/patient/42',
      '/api/healthcare/credentials',
    ]);
  });

  it('treats only community and platform admins as the health office', () => {
    expect(isHealthOffice(['RESIDENT', 'COMMUNITY_ADMIN'])).toBe(true);
    expect(isHealthOffice(['ROLE_SUPER_ADMIN'])).toBe(true);
    expect(isHealthOffice(['RESIDENT', 'FACILITY_MANAGER'])).toBe(false);
    expect(isHealthOffice([])).toBe(false);
  });
});
