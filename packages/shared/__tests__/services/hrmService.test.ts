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
});
