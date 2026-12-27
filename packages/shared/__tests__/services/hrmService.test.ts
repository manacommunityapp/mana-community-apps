import api from '@/services/apiClient';
import { hrmService } from '@/services/hrmService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('HRM mobile service routes & selfie punch parity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('routes leave types, onboarding, offboarding, and expense submit to exact backend paths', async () => {
    const getMock = api.get as jest.Mock;
    const postMock = api.post as jest.Mock;
    getMock.mockResolvedValue({ data: [] });
    postMock.mockResolvedValue({ data: { id: 1 } });

    await hrmService.getLeaveTypes(10);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/leaves/organizations/10/leave-types');

    await hrmService.getOnboardingTasks(10, 42);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/organizations/10/onboarding/employees/42/tasks');

    await hrmService.getOffboardingTasks(10, 42);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/organizations/10/offboarding/employees/42/tasks');

    await hrmService.submitExpenseClaim(10, 99);
    expect(postMock).toHaveBeenCalledWith('/v1/hr/expenses/organizations/10/claims/99/submit', {});

    await hrmService.checkIn(10, {
      latitude: 12.9716,
      longitude: 77.5946,
      source: 'SELFIE',
      selfieMediaId: 'media-selfie-1',
    });
    expect(postMock).toHaveBeenCalledWith('/v1/hr/attendance/check-in?orgId=10', {
      latitude: 12.9716,
      longitude: 77.5946,
      source: 'SELFIE',
      selfieMediaId: 'media-selfie-1',
    });
  });
  it('routes payslip PDFs and tax declarations to the payroll endpoints', async () => {
    const getMock = api.get as jest.Mock;
    const putMock = api.put as jest.Mock;
    getMock.mockResolvedValue({ data: new ArrayBuffer(4) });
    putMock.mockResolvedValue({ data: {} });

    await hrmService.downloadPayslipPdf(10, 900);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/payroll/payslips/900/pdf?orgId=10', { responseType: 'arraybuffer' });

    await hrmService.getMyTaxDeclaration(10, '2026-27');
    expect(getMock).toHaveBeenCalledWith('/v1/hr/payroll/my-tax-declaration?orgId=10&financialYear=2026-27');

    await hrmService.saveMyTaxDeclaration(10, { taxRegime: 'OLD', section80c: 150000 });
    expect(putMock).toHaveBeenCalledWith('/v1/hr/payroll/my-tax-declaration?orgId=10', { taxRegime: 'OLD', section80c: 150000 });
  });

  it('routes Mana Workforce 360 pool, jobs, handover, and operational endpoints to exact backend paths', async () => {
    const getMock = api.get as jest.Mock;
    const postMock = api.post as jest.Mock;
    const putMock = api.put as jest.Mock;
    const patchMock = api.patch as jest.Mock;
    getMock.mockResolvedValue({ data: [] });
    postMock.mockResolvedValue({ data: { id: 1 } });
    putMock.mockResolvedValue({ data: { id: 1 } });
    patchMock.mockResolvedValue({ data: { id: 1 } });

    await hrmService.respondToPoolApplication(10, 20, 30, 'accept', 'Welcome');
    expect(postMock).toHaveBeenCalledWith('/api/v1/mw/pool/orgs/10/applications/30/respond', {
      decision: 'ACCEPTED',
      employerNote: 'Welcome',
    });

    await hrmService.getContractByApplication(30);
    expect(getMock).toHaveBeenCalledWith('/api/v1/mw/pool/applications/30/contract');

    await hrmService.consentToContract(55, 'idem-55');
    expect(postMock).toHaveBeenCalledWith(
      '/api/v1/mw/pool/contracts/55/consent',
      {},
      { headers: { 'X-Idempotency-Key': 'idem-55' } },
    );

    await hrmService.getOrgJobListings(10);
    expect(getMock).toHaveBeenCalledWith('/api/v1/mw/jobs/orgs/10/listings');

    await hrmService.pauseJobListing(10, 77);
    expect(patchMock).toHaveBeenCalledWith('/api/v1/mw/jobs/orgs/10/listings/77/pause');

    await hrmService.closeJobListing(10, 77);
    expect(patchMock).toHaveBeenCalledWith('/api/v1/mw/jobs/orgs/10/listings/77/close');

    await hrmService.respondToJobApplication(10, 77, 88, 'SHORTLISTED', 'Next round');
    expect(postMock).toHaveBeenCalledWith(
      '/api/v1/mw/jobs/orgs/10/listings/77/applications/88/respond',
      { status: 'SHORTLISTED', employerNote: 'Next round' },
    );

    await hrmService.getHandovers(10, '2026-12-24');
    expect(getMock).toHaveBeenCalledWith('/api/v1/mw/handover/orgs/10/handovers?date=2026-12-24');

    await hrmService.acknowledgeHandover(10, 91);
    expect(putMock).toHaveBeenCalledWith('/api/v1/mw/handover/orgs/10/handovers/91/acknowledge');

    await hrmService.getOrgAssignments(10, 'MANA_FRESH', 'ASSIGNED');
    expect(getMock).toHaveBeenCalledWith('/api/v1/mw/operational/orgs/10/assignments?module=MANA_FRESH&status=ASSIGNED');

    await hrmService.getHomesAssignments(10);
    expect(getMock).toHaveBeenCalledWith('/api/v1/mw/integrations/homes/10/assignments');

    await hrmService.completeSportsAssignment(10, 55, 5, 'Completed');
    expect(putMock).toHaveBeenCalledWith('/api/v1/mw/integrations/sports/10/assignments/55/complete', {
      performanceScore: 5,
      notes: 'Completed',
    });
  });

  // [call, verb, address, body, query values]. Each matches the server's HR controllers.
  type Case = [string, () => Promise<unknown>, 'get' | 'post' | 'put' | 'patch', unknown[]];
  const orgOnly = { params: { orgId: 10 } };
  const cases: Case[] = [
    ['profile update', () => hrmService.updateMyProfile(10, { phone: '1' }), 'patch', ['/v1/hr/organizations/10/employees/me', { phone: '1' }]],
    ['goals', () => hrmService.getGoals(10, 42), 'get', ['/v1/hr/performance/employees/42/goals', { params: { orgId: '10' } }]],
    ['goals of a cycle', () => hrmService.getGoals(10, 42, 5), 'get', ['/v1/hr/performance/employees/42/goals', { params: { orgId: '10', cycleId: '5' } }]],
    ['goal progress', () => hrmService.updateGoalProgress(10, 7, 50), 'patch', ['/v1/hr/performance/goals/7/progress', null, { params: { orgId: 10, achievementPercent: 50 } }]],
    ['self appraisal', () => hrmService.submitSelfAppraisal(10, 42, 5, 4, 'Good'), 'post', ['/v1/hr/performance/employees/42/self-appraisal', null, { params: { orgId: 10, cycleId: 5, rating: 4, comments: 'Good' } }]],
    ['OKRs', () => hrmService.getOkrs(10, 42), 'get', ['/v1/hr/performance/employees/42/okrs', orgOnly]],
    ['new OKR', () => hrmService.createOkr(10, { employeeId: 42, objective: 'Grow', keyResults: [] }), 'post', ['/v1/hr/performance/organizations/10/okrs', { employeeId: 42, objective: 'Grow', keyResults: [] }]],
    ['key result', () => hrmService.updateKeyResult(10, 8, 75), 'patch', ['/v1/hr/performance/key-results/8/progress', null, { params: { orgId: 10, progressPercent: 75, currentValue: undefined } }]],
    ['feedback', () => hrmService.submitFeedback(10, 9, { overallRating: 4 }), 'post', ['/v1/hr/performance/feedback-requests/9/respond', { overallRating: 4 }, orgOnly]],
    ['enrollments', () => hrmService.getMyEnrollments(10, 42), 'get', ['/v1/hr/learning/employees/42/enrollments', orgOnly]],
    ['certifications', () => hrmService.getMyCertifications(10, 42), 'get', ['/v1/hr/learning/employees/42/certifications', orgOnly]],
    ['career path', () => hrmService.getCareerPath(10, 42), 'get', ['/v1/hr/learning/employees/42/career-path', orgOnly]],
    ['alerts', () => hrmService.getComplianceAlerts(10), 'get', ['/v1/hr/compliance/organizations/10/alerts']],
    ['generate alerts', () => hrmService.generateComplianceAlerts(10), 'post', ['/v1/hr/compliance/organizations/10/alerts/generate']],
    ['acknowledge alert', () => hrmService.acknowledgeAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/acknowledge']],
    ['dismiss alert', () => hrmService.dismissAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/dismiss']],
    ['resolve alert', () => hrmService.resolveComplianceAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/resolve']],
    ['analytics dashboard', () => hrmService.getHrAnalyticsDashboard(10), 'get', ['/v1/hr/analytics/organizations/10/dashboard']],
    ['department breakdown', () => hrmService.getDepartmentBreakdown(10), 'get', ['/v1/hr/analytics/organizations/10/department-breakdown']],
    ['workforce metrics', () => hrmService.getWorkforceMetrics(10), 'get', ['/v1/hr/analytics/organizations/10/workforce-metrics']],
  ];

  it.each(cases)('sends what the server reads: %s', async (_name, call, verb, expected) => {
    const send = api[verb] as jest.Mock;
    send.mockResolvedValue({ data: {} });
    await call();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]).toEqual(expected);
  });
});
