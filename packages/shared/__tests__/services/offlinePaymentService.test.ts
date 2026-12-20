jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { offlinePaymentService } from '@/services/offlinePaymentService';

describe('offlinePaymentService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('sends what the resident paid, how and when, for the office to verify', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 4, status: 'PENDING' } } as never);
    const claim = await offlinePaymentService.submit({
      invoiceId: 12, mode: 'CHEQUE', amount: 2500, referenceNo: '000123', paidOn: '2026-12-07',
    });
    expect(post).toHaveBeenCalledWith('/finance/offline-payments', {
      invoiceId: 12, mode: 'CHEQUE', amount: 2500, referenceNo: '000123', paidOn: '2026-12-07',
    });
    expect(claim.status).toBe('PENDING');
  });
});
