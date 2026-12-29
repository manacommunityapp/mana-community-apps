jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: {
    warn: jest.fn(),
    info: jest.fn(),
    security: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

import api from '@/services/apiClient';
import { maintenanceDuesService, type MaintenanceBillDto } from '@/services/maintenanceDuesService';

describe('maintenanceDuesService explicit API error handling', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('returns pending bills when API returns an array (including legitimate empty accounts)', async () => {
    const bills: MaintenanceBillDto[] = [
      {
        id: 'bill-1',
        monthYear: 'Dec 2026',
        billNumber: 'INV-2026-12',
        maintenanceAmount: 3500,
        waterCharges: 250,
        sinkingFund: 500,
        penaltyLateFee: 0,
        totalAmount: 4250,
        dueDate: '2026-12-15',
        status: 'PENDING',
      },
    ];
    const getSpy = jest.spyOn(api, 'get')
      .mockResolvedValueOnce({ data: bills } as any)
      .mockResolvedValueOnce({ data: [] } as any);

    await expect(maintenanceDuesService.getPendingBills()).resolves.toEqual(bills);
    await expect(maintenanceDuesService.getPendingBills()).resolves.toEqual([]);
    expect(getSpy).toHaveBeenCalledWith('/finance/maintenance/bills/pending');
  });

  it('rejects getPendingBills with explicit server error instead of returning an empty array on outage', async () => {
    const backendOutage = Object.assign(new Error('Request failed with status code 503'), {
      response: {
        status: 503,
        data: { message: 'Billing service temporarily unavailable' },
      },
    });
    jest.spyOn(api, 'get').mockRejectedValueOnce(backendOutage);

    await expect(maintenanceDuesService.getPendingBills()).rejects.toMatchObject({
      message: 'Billing service temporarily unavailable',
      statusCode: 503,
    });
  });

  it('rejects getPendingBills on network errors and malformed non-array payloads', async () => {
    jest.spyOn(api, 'get')
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: { unexpected: true } } as any);

    await expect(maintenanceDuesService.getPendingBills()).rejects.toThrow('Network Error');
    await expect(maintenanceDuesService.getPendingBills()).rejects.toThrow(/Unexpected server response/);
  });

  it('rejects getPaymentHistory with explicit server error instead of returning an empty array on outage', async () => {
    const backendError = Object.assign(new Error('Internal Server Error'), {
      response: {
        status: 500,
        data: { message: 'Unable to fetch payment ledger from server' },
      },
    });
    jest.spyOn(api, 'get').mockRejectedValueOnce(backendError);

    await expect(maintenanceDuesService.getPaymentHistory()).rejects.toMatchObject({
      message: 'Unable to fetch payment ledger from server',
      statusCode: 500,
    });
  });

  it('rejects getPaymentHistory on malformed non-array payloads and returns arrays on success', async () => {
    const history: MaintenanceBillDto[] = [
      {
        id: 'bill-0',
        monthYear: 'Nov 2026',
        billNumber: 'INV-2026-11',
        maintenanceAmount: 3500,
        waterCharges: 200,
        sinkingFund: 500,
        penaltyLateFee: 0,
        totalAmount: 4200,
        dueDate: '2026-11-15',
        status: 'PAID',
        paidAt: '2026-11-10',
      },
    ];
    jest.spyOn(api, 'get')
      .mockResolvedValueOnce({ data: history } as any)
      .mockResolvedValueOnce({ data: null } as any);

    await expect(maintenanceDuesService.getPaymentHistory()).resolves.toEqual(history);
    await expect(maintenanceDuesService.getPaymentHistory()).rejects.toThrow(/Unexpected server response/);
  });

  it('keeps payment initiation and verification server-authoritative', async () => {
    jest.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: {} } as any)
      .mockResolvedValueOnce({ data: { success: false, message: 'Invalid signature' } } as any);

    await expect(maintenanceDuesService.initiatePayment('bill-1')).rejects.toThrow(/did not return an order/);
    await expect(
      maintenanceDuesService.verifyPayment({
        billId: 'bill-1',
        orderId: 'ord-1',
        paymentId: 'pay-1',
        method: 'UPI',
      }),
    ).rejects.toThrow('Invalid signature');
  });

  it('removes dead client-local settlement helpers and propagates wallet confirmation failures', async () => {
    expect((maintenanceDuesService as unknown as Record<string, unknown>).settleLocalBill).toBeUndefined();

    const postSpy = jest.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: { success: true, newBalance: 1500, receiptNumber: 'RCPT-42' } } as any)
      .mockResolvedValueOnce({ data: { success: false } } as any);

    await expect(maintenanceDuesService.payWithWallet('bill-99', 500)).resolves.toEqual({
      success: true,
      newBalance: 1500,
      receiptNumber: 'RCPT-42',
    });
    expect(postSpy).toHaveBeenCalledWith('/finance/maintenance/pay-wallet/bill-99', { amount: 500 });

    await expect(maintenanceDuesService.payWithWallet('bill-99', 500)).rejects.toThrow(
      /not confirmed by the server/
    );
  });

  it('passes status, date, and charge category filters to getStatementCsv', async () => {
    const getSpy = jest.spyOn(api, 'get').mockResolvedValueOnce({ data: 'Invoice Number,Maintenance\r\n' } as any);

    const csv = await maintenanceDuesService.getStatementCsv({
      fromDate: '2026-05-01',
      toDate: '2026-05-31',
      status: 'UNPAID',
      category: 'WATER',
    });

    expect(csv).toContain('Invoice Number');
    expect(getSpy).toHaveBeenCalledWith(
      '/finance/maintenance/bills/statement?fromDate=2026-05-01&toDate=2026-05-31&status=UNPAID&category=WATER',
      { responseType: 'text' },
    );
  });
});
