import api from '@/services/apiClient';
import { academyService } from '@/services/academyService';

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

const mockApi = api as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  delete: jest.Mock;
};

describe('Mobile AcademyService contract alignment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('unwraps both plain arrays and paginated content responses', async () => {
    mockApi.get.mockResolvedValueOnce({ data: [{ id: '1', title: 'Yoga' }] });
    const list = await academyService.getPrograms();
    expect(list).toHaveLength(1);

    mockApi.get.mockResolvedValueOnce({ data: { content: [{ id: '2', title: 'Chess' }] } });
    const paged = await academyService.getPrograms('SPORTS');
    expect(paged).toHaveLength(1);
    expect(paged[0].title).toBe('Chess');
  });

  it('dispatches roster, cancel enrollment, review, and certificate issuance endpoints', async () => {
    mockApi.get.mockResolvedValueOnce({ data: [{ id: 'en-1', studentName: 'Ravi' }] });
    const roster = await academyService.getProgramRoster('42');
    expect(roster).toHaveLength(1);
    expect(mockApi.get).toHaveBeenCalledWith('/academy/programs/42/roster');

    mockApi.delete.mockResolvedValueOnce({ data: null });
    await academyService.cancelEnrollment('42');
    expect(mockApi.delete).toHaveBeenCalledWith('/academy/programs/42/enroll');

    mockApi.post.mockResolvedValueOnce({ data: { id: 'rev-1', overallRating: 5 } });
    await academyService.submitProgramReview('42', 5, 'Great');
    expect(mockApi.post).toHaveBeenCalledWith('/academy/programs/42/reviews', {
      overallRating: 5,
      reviewComment: 'Great',
    });

    mockApi.post.mockResolvedValueOnce({ data: [{ id: 'cert-1' }] });
    const certs = await academyService.issueProgramCertificates('42');
    expect(certs).toHaveLength(1);
    expect(mockApi.post).toHaveBeenCalledWith('/academy/programs/42/certificates/issue');

    mockApi.get.mockResolvedValueOnce({ data: { primaryGateway: 'CASHFREE', gatewayOptions: ['CASHFREE', 'RAZORPAY'], manualPaymentEnabled: true } });
    const opts = await academyService.getCheckoutOptions();
    expect(opts.primaryGateway).toBe('CASHFREE');

    mockApi.post.mockResolvedValueOnce({ data: { provider: 'CASHFREE', gatewayOrderId: 'CF-1', amount: 499 } });
    const ord = await academyService.createProgramPaymentOrder('42', 'CASHFREE');
    expect(ord.gatewayOrderId).toBe('CF-1');
  });
});
