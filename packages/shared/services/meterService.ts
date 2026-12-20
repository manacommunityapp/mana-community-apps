import api from './apiClient';

export interface MeterView {
  meterId: number;
  unitNumber: string;
  balance: number;
  lowBalanceThreshold: number;
  ratePerUnit: number;
  totalConsumed: number;
  lowBalance: boolean;
  disconnected: boolean;
  walletBalance: number;
}

/** A resident's own prepaid meter, topped up from their advance wallet. */
export const meterService = {
  async mine(): Promise<MeterView[]> {
    const res = await api.get<MeterView[]>('/meters/mine');
    return Array.isArray(res.data) ? res.data : [];
  },

  async recharge(meterId: number, amount: number): Promise<MeterView> {
    const res = await api.post<MeterView>(`/meters/mine/${meterId}/recharge`, { amount });
    return res.data;
  },
};
