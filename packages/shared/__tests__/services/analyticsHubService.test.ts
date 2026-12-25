import { analyticsHubService } from '@/services/analyticsHubService';
import api from '@/services/apiClient';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const mockGet = api.get as jest.Mock;

describe('analyticsHubService', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('unwraps modules from ApiResponse envelope', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: [
          {
            key: 'my-education',
            label: 'My education & children',
            group: 'Personal',
            description: 'Linked students',
            scope: 'PERSONAL',
            pages: [{ key: 'overview', label: 'Overview', description: 'Summary' }],
          },
        ],
      },
    });

    const modules = await analyticsHubService.getModules();
    expect(mockGet).toHaveBeenCalledWith('/analytics/hub');
    expect(modules).toHaveLength(1);
    expect(modules[0].key).toBe('my-education');
  });

  it('fetches a scoped analytics report with date range params', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          module: 'education-workspace',
          page: 'overview',
          from: '2026-11-26',
          to: '2026-12-26',
          kpis: [],
          attention: [],
          charts: [],
          notes: [],
        },
      },
    });

    const report = await analyticsHubService.getReport('education-workspace', 'overview', '2026-11-26', '2026-12-26');
    expect(mockGet).toHaveBeenCalledWith('/analytics/hub/education-workspace/overview', {
      params: { from: '2026-11-26', to: '2026-12-26' },
    });
    expect(report.module).toBe('education-workspace');
  });
});
