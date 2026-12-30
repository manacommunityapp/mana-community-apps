import { apiClient } from './apiClient';

export interface GoldPrice {
  per_gram_22k: number;
  per_gram_24k: number;
  change_pct_24h: number;
  updated_at: string;
}

export interface GoldHolding {
  id: string;
  grams: number;
  purity: '22K' | '24K';
  avg_buy_price: number;
  current_value: number;
  unrealised_pnl: number;
  unrealised_pnl_pct: number;
}

export interface GoldTransaction {
  id: string;
  type: 'BUY' | 'SELL';
  grams: number;
  price_per_gram: number;
  amount: number;
  purity: '22K' | '24K';
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  created_at: string;
  upi_ref?: string;
}

export interface GoldBuyResult {
  upi_intent_url: string | null;
  phone_pe_url: string | null;
  transaction_ref: string;
  grams: number;
  amount: number;
}

export const goldService = {
  async getPrice(): Promise<GoldPrice> {
    const { data: d } = await apiClient.get<GoldPrice>('/v1/gold/price');
    return d;
  },

  async getHoldings(): Promise<GoldHolding[]> {
    const { data: d } = await apiClient.get<GoldHolding[]>('/v1/gold/holdings');
    return Array.isArray(d) ? d : [];
  },

  async getHistory(): Promise<GoldTransaction[]> {
    const { data: d } = await apiClient.get<GoldTransaction[]>('/v1/gold/transactions');
    return Array.isArray(d) ? d : [];
  },

  async buy(amountInr: number, purity: '22K' | '24K'): Promise<GoldBuyResult> {
    const { data: d } = await apiClient.post<GoldBuyResult>('/v1/gold/buy', {
      amount_inr: amountInr,
      purity,
    });
    if (!d?.transaction_ref) {
      throw new Error('Gold purchase could not be initiated: server did not return a transaction reference.');
    }
    return {
      ...d,
      upi_intent_url: d.upi_intent_url ?? null,
      phone_pe_url: d.phone_pe_url ?? null,
    };
  },

  async sell(grams: number, purity: '22K' | '24K'): Promise<{ transaction_ref: string; amount: number }> {
    const { data: d } = await apiClient.post<{ transaction_ref: string; amount: number }>('/v1/gold/sell', {
      grams,
      purity,
    });
    if (!d?.transaction_ref) {
      throw new Error('Gold sale could not be completed: server did not return a transaction reference.');
    }
    return d;
  },
};
