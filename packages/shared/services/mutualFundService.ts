import { apiClient } from './apiClient';

export type FundCategory = 'ELSS' | 'LARGE_CAP' | 'MID_CAP' | 'SMALL_CAP' | 'INDEX' | 'LIQUID' | 'HYBRID';

export interface MutualFund {
  id: string;
  name: string;
  short_name: string;
  category: FundCategory;
  amc: string;
  nav: number;
  nav_change_pct: number;
  returns_1y: number;
  returns_3y: number;
  returns_5y: number;
  risk: 'LOW' | 'MODERATE' | 'HIGH';
  min_sip: number;
  min_lumpsum: number;
  rating: number;
}

export interface SipMandate {
  id: string;
  fund_id: string;
  fund_name: string;
  amount: number;
  sip_date: number;
  status: 'ACTIVE' | 'PAUSED' | 'CANCELLED';
  next_installment: string;
  total_invested: number;
  current_value: number;
}

export interface MFHolding {
  fund_id: string;
  fund_name: string;
  units: number;
  avg_nav: number;
  current_nav: number;
  invested_amount: number;
  current_value: number;
  pnl: number;
  pnl_pct: number;
}

export interface InvestResult {
  upi_intent_url: string | null;
  phone_pe_url: string | null;
  transaction_ref: string;
  units: number;
  amount: number;
}

export const mutualFundService = {
  async getFunds(category?: FundCategory): Promise<MutualFund[]> {
    const url = category ? `/v1/mf/funds?category=${category}` : '/v1/mf/funds';
    const { data: d } = await apiClient.get<MutualFund[]>(url);
    return Array.isArray(d) ? d : [];
  },

  async getHoldings(): Promise<MFHolding[]> {
    const { data: d } = await apiClient.get<MFHolding[]>('/v1/mf/holdings');
    return Array.isArray(d) ? d : [];
  },

  async getSips(): Promise<SipMandate[]> {
    const { data: d } = await apiClient.get<SipMandate[]>('/v1/mf/sips');
    return Array.isArray(d) ? d : [];
  },

  async invest(fundId: string, amount: number, type: 'SIP' | 'LUMPSUM', sipDate?: number): Promise<InvestResult> {
    const { data: d } = await apiClient.post<InvestResult>('/v1/mf/invest', {
      fund_id: fundId,
      amount,
      type,
      sip_date: sipDate,
    });
    if (!d?.transaction_ref) {
      throw new Error('Investment could not be initiated: server did not return a transaction reference.');
    }
    return {
      ...d,
      upi_intent_url: d.upi_intent_url ?? null,
      phone_pe_url: d.phone_pe_url ?? null,
    };
  },

  async pauseSip(sipId: string): Promise<void> {
    await apiClient.post(`/v1/mf/sips/${sipId}/pause`);
  },

  async cancelSip(sipId: string): Promise<void> {
    await apiClient.delete(`/v1/mf/sips/${sipId}/cancel`);
  },
};
