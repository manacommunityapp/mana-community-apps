import api from './apiClient';

export type SplitType = 'EQUAL' | 'CUSTOM' | 'PERCENTAGE';

export interface SplitMember {
  user_id: string;
  name: string;
  flat?: string;
  share_amount: number;
  share_pct?: number;
  status: 'PENDING' | 'PAID' | 'DECLINED';
  upi_vpa?: string;
  paid_at?: string;
}

export interface SplitBill {
  id: string;
  title: string;
  description?: string;
  total_amount: number;
  split_type: SplitType;
  created_by: string;
  created_by_name: string;
  members: SplitMember[];
  settled_amount: number;
  pending_amount: number;
  status: 'OPEN' | 'PARTIALLY_SETTLED' | 'SETTLED';
  created_at: string;
  category: 'MAINTENANCE' | 'EVENT' | 'UTILITY' | 'FOOD' | 'OTHER';
}

export interface SettleResult {
  upi_intent_url: string;
  phone_pe_url: string;
  transaction_ref: string;
  amount: number;
}

export const splitBillService = {
  async getSplits(): Promise<SplitBill[]> {
    const res = await api.get<SplitBill[]>('/v1/split/my-splits');
    return Array.isArray(res.data) ? res.data : [];
  },

  async createSplit(payload: {
    title: string;
    description?: string;
    total_amount: number;
    split_type: SplitType;
    members: { user_id: string; name: string; flat?: string; share_amount: number }[];
    category: SplitBill['category'];
  }): Promise<SplitBill> {
    // The split is created server-side so every member sees it. A failure propagates —
    // never hand back a locally-minted split that only exists on this device.
    const res = await api.post<SplitBill>('/v1/split/create', payload);
    if (!res.data?.id) {
      throw new Error('Split could not be created: the server did not return a split.');
    }
    return res.data;
  },

  async settle(splitId: string, memberId: string, amount: number, payeeName: string): Promise<SettleResult> {
    // The UPI intent and transaction reference must be issued by the server so the
    // settlement is actually tracked. Never mint a payment intent on the client.
    const res = await api.post<SettleResult>(`/v1/split/${splitId}/settle`, {
      member_id: memberId,
      amount,
      payee_name: payeeName,
    });
    if (!res.data?.upi_intent_url) {
      throw new Error('Settlement could not be initiated: the server did not return a payment intent.');
    }
    return res.data;
  },
};
