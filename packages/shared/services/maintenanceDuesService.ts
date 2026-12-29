import api from './apiClient';
import { secureLog } from '@/security';

export interface BillChargeDto {
  item: string;
  amount: number;
}

export interface MaintenanceBillDto {
  id: string;
  monthYear: string;
  billNumber: string;
  maintenanceAmount: number;
  waterCharges: number;
  sinkingFund: number;
  parkingCharges?: number;
  discountAmount?: number;
  penaltyLateFee: number;
  totalAmount: number;
  paidAmount?: number;
  dueAmount?: number;
  dueDate: string;
  status: 'PENDING' | 'PAID' | 'OVERDUE' | 'PARTIAL';
  charges?: BillChargeDto[];
  receiptUrl?: string;
  paymentMethod?: string;
  paidAt?: string;
}

export interface PaymentInitiationResponse {
  orderId: string;
  amount: number;
  key: string;
  currency?: string;
}

export interface PaymentVerificationRequest {
  billId: string;
  orderId: string;
  paymentId: string;
  signature?: string;
  method: 'UPI' | 'WALLET' | 'CARD' | string;
}

export interface PaymentVerificationResponse {
  success: boolean;
  receiptNumber: string;
  paidAt?: string;
  message?: string;
}

export interface WalletBalanceResponse {
  balance: number;
  currency: string;
}

function buildMaintenanceApiError(err: unknown, fallbackMessage: string): Error {
  if (err instanceof Error) {
    const serverMessage = (err as any)?.response?.data?.message;
    const statusCode = (err as any)?.response?.status ?? (err as any)?.statusCode;
    if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      const apiError = new Error(serverMessage.trim());
      if (statusCode !== undefined) {
        (apiError as any).statusCode = statusCode;
      }
      (apiError as any).cause = err;
      return apiError;
    }
    if (statusCode !== undefined && (err as any).statusCode === undefined) {
      (err as any).statusCode = statusCode;
    }
    return err;
  }
  return new Error(fallbackMessage);
}

export const maintenanceDuesService = {
  /**
   * GET /finance/maintenance/bills/pending
   */
  async getPendingBills(): Promise<MaintenanceBillDto[]> {
    try {
      const res = await api.get<MaintenanceBillDto[]>('/finance/maintenance/bills/pending');
      if (!Array.isArray(res.data)) {
        throw new Error('Unexpected server response while loading pending maintenance bills.');
      }
      return res.data;
    } catch (err) {
      secureLog.warn('[maintenanceDuesService] Backend pending bills unavailable', err);
      throw buildMaintenanceApiError(err, 'Unable to load pending maintenance bills.');
    }
  },

  /**
   * GET /finance/maintenance/bills/statement
   */
  async getStatementCsv(filters: { fromDate?: string; toDate?: string; status?: string; category?: string } = {}): Promise<string> {
    const params = new URLSearchParams();
    if (filters.fromDate) params.set("fromDate", filters.fromDate);
    if (filters.toDate) params.set("toDate", filters.toDate);
    if (filters.status) params.set("status", filters.status);
    if (filters.category) params.set("category", filters.category);
    const query = params.toString();
    const response = await api.get<string>(
      `/finance/maintenance/bills/statement${query ? `?${query}` : ""}`,
      { responseType: "text" }
    );
    if (typeof response.data !== "string") throw new Error("Maintenance statement was not returned as CSV.");
    return response.data;
  },

  /**
   * GET /finance/maintenance/bills/history
   */
  async getPaymentHistory(): Promise<MaintenanceBillDto[]> {
    try {
      const res = await api.get<MaintenanceBillDto[]>('/finance/maintenance/bills/history');
      if (!Array.isArray(res.data)) {
        throw new Error('Unexpected server response while loading maintenance payment history.');
      }
      return res.data;
    } catch (err) {
      secureLog.warn('[maintenanceDuesService] Backend payment history unavailable', err);
      throw buildMaintenanceApiError(err, 'Unable to load maintenance payment history.');
    }
  },

  /**
   * POST /finance/maintenance/pay/{billId} with hybrid fallback
   */
  async initiatePayment(billId: string): Promise<PaymentInitiationResponse> {
    // Order ids, amounts and gateway keys are server-authoritative. If the server cannot
    // be reached, there is no order — fail loudly rather than mint one on the client.
    const res = await api.post<PaymentInitiationResponse>(`/finance/maintenance/pay/${billId}`);
    if (!res.data?.orderId) {
      throw new Error('Payment could not be initiated: the server did not return an order.');
    }
    return res.data;
  },

  /**
   * POST /finance/maintenance/verify with hybrid fallback
   */
  async verifyPayment(payload: PaymentVerificationRequest): Promise<PaymentVerificationResponse> {
    // Only the server can confirm a payment and issue a receipt number. Any failure here
    // propagates — we never invent a receipt for an unverified payment.
    const res = await api.post<PaymentVerificationResponse>('/finance/maintenance/verify', payload);
    if (!res.data?.success) {
      throw new Error(res.data?.message || 'Payment could not be verified by the server.');
    }
    return res.data;
  },

  /**
   * GET /finance/wallet/balance
   */
  async getWalletBalance(): Promise<WalletBalanceResponse> {
    // The wallet balance is server-authoritative; there is no local mirror to fall back on.
    const res = await api.get<WalletBalanceResponse>('/finance/wallet/balance');
    if (!res.data || typeof res.data.balance !== 'number') {
      throw new Error('Wallet balance unavailable.');
    }
    return res.data;
  },

  /**
   * POST /finance/maintenance/pay-wallet with hybrid fallback
   */
  async payWithWallet(billId: string, amount: number): Promise<{ success: boolean; newBalance: number; receiptNumber?: string }> {
    // The wallet is debited server-side only. No local balance mutation, no local receipt.
    const res = await api.post<{ success: boolean; newBalance: number; receiptNumber?: string }>(
      `/finance/maintenance/pay-wallet/${billId}`,
      { amount },
    );
    if (!res.data?.success) {
      throw new Error('Wallet payment was not confirmed by the server.');
    }
    return res.data;
  },

  /**
   * GET /finance/maintenance/bills/{id}/receipt with hybrid fallback
   */
  async downloadReceipt(billId: string): Promise<{ downloadUrl: string }> {
    // Only the server can hand out an official receipt URL. Never synthesize one.
    const res = await api.get<{ downloadUrl: string }>(`/finance/maintenance/bills/${billId}/receipt`);
    if (!res.data?.downloadUrl) {
      throw new Error('Official receipt is not available for this bill.');
    }
    return res.data;
  },
};
