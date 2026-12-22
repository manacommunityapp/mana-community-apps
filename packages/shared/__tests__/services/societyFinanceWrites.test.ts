import api from '@/services/apiClient';
import { societyFinanceService } from '@/services/societyFinanceService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };
const httpError = (status: number, message?: string) =>
  Object.assign(new Error(`HTTP ${status}`), { response: { status, data: message ? { message } : {} } });

describe('society finance writes', () => {
  beforeEach(() => jest.clearAllMocks());

  it('never sends a refused payment a second time, and shows the server reason', async () => {
    mockApi.post.mockRejectedValueOnce(httpError(403, 'Unauthorized: Your role cannot approve or pay society money'));
    await expect(societyFinanceService.payVendorBill({ billId: '71', amount: 100 } as any))
      .rejects.toThrow('Your role cannot approve or pay society money');
    expect(mockApi.post).toHaveBeenCalledTimes(1);
  });

  it('tries the other address only when the first does not exist', async () => {
    mockApi.post.mockRejectedValueOnce(httpError(404)).mockResolvedValueOnce({ data: { id: 71, status: 'PAID' } });
    await expect(societyFinanceService.payVendorBill({ billId: '71', amount: 100 } as any)).resolves.toEqual({ id: 71, status: 'PAID' });
    expect(mockApi.post).toHaveBeenCalledTimes(2);
  });

  it('reports a failed load instead of showing an empty list', async () => {
    mockApi.get.mockRejectedValueOnce(httpError(500));
    await expect(societyFinanceService.getVendorBills()).rejects.toThrow();
    mockApi.get.mockRejectedValueOnce(httpError(404)).mockRejectedValueOnce(httpError(404));
    await expect(societyFinanceService.getVendorBills()).resolves.toEqual([]);
  });
});
