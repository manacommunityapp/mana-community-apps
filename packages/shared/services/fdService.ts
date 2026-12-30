import { apiClient } from './apiClient';

export interface FDProduct {
  id: string;
  bank: string;
  bank_icon: string;
  category: 'BANK' | 'NBFC' | 'POST_OFFICE';
  interest_rate: number;
  senior_rate: number;
  min_amount: number;
  max_amount: number;
  tenures: { label: string; months: number; rate: number }[];
  is_tax_saver: boolean;
  rating: string;
}

export interface FDBooking {
  id: string;
  product_id: string;
  bank: string;
  principal: number;
  interest_rate: number;
  tenure_months: number;
  tenure_label: string;
  maturity_amount: number;
  interest_earned: number;
  start_date: string;
  maturity_date: string;
  status: 'ACTIVE' | 'MATURED' | 'PREMATURE_CLOSED';
  fd_number: string;
}

export interface FDBookResult {
  fd_number: string;
  upi_intent_url: string | null;
  phone_pe_url: string | null;
  transaction_ref: string;
  principal: number;
  maturity_amount: number;
  maturity_date: string;
}

function calcMaturity(principal: number, ratePercent: number, months: number): number {
  const r = ratePercent / 100 / 4;
  const n = months / 3;
  return Math.round(principal * Math.pow(1 + r, n));
}

// ── Service ──────────────────────────────────────────────────────────────────

export const fdService = {
  async getProducts(): Promise<FDProduct[]> {
    const { data } = await apiClient.get<FDProduct[]>('/v1/fd/products');
    return Array.isArray(data) ? data : [];
  },

  async getMyFDs(): Promise<FDBooking[]> {
    const { data } = await apiClient.get<FDBooking[]>('/v1/fd/my-fds');
    return Array.isArray(data) ? data : [];
  },

  async book(payload: { product_id: string; principal: number; tenure_months: number; rate: number }): Promise<FDBookResult> {
    const { data } = await apiClient.post<FDBookResult>('/v1/fd/book', payload);
    if (!data?.fd_number) {
      throw new Error('FD booking could not be initiated: server did not return a booking reference.');
    }
    return {
      ...data,
      upi_intent_url: data.upi_intent_url ?? null,
      phone_pe_url: data.phone_pe_url ?? null,
    };
  },

  calcMaturity,
};
