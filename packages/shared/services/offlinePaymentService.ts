import api from './apiClient';

export type OfflineMode = 'CASH' | 'CHEQUE' | 'EFT' | 'UPI';

export interface OfflinePaymentInput {
  invoiceId: number;
  mode: OfflineMode;
  amount: number;
  referenceNo?: string;
  paidOn: string;
  note?: string;
}

export interface OfflinePaymentClaim {
  id: number;
  invoiceId: number;
  mode: string;
  amount: number;
  referenceNo?: string | null;
  paidOn: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  decisionNote?: string | null;
}

/** A resident tells the office they paid a bill by cash, cheque or transfer; the office checks it. */
export const offlinePaymentService = {
  async submit(input: OfflinePaymentInput): Promise<OfflinePaymentClaim> {
    const res = await api.post<OfflinePaymentClaim>('/finance/offline-payments', input);
    return res.data;
  },
};
