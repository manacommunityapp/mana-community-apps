import { apiClient } from './apiClient';

export interface LoanOffer {
  id: string;
  lender: string;
  lender_icon: string;
  type: 'PERSONAL' | 'HOME' | 'VEHICLE' | 'EDUCATION' | 'GOLD';
  min_amount: number;
  max_amount: number;
  interest_rate_min: number;
  interest_rate_max: number;
  max_tenure_months: number;
  processing_fee_pct: number;
  disbursal_time: string;
  features: string[];
  pre_approved?: boolean;
}

export interface LoanApplication {
  id: string;
  offer_id: string;
  lender: string;
  type: string;
  amount: number;
  interest_rate: number;
  tenure_months: number;
  emi: number;
  total_payable: number;
  disbursed_date: string;
  next_emi_date: string;
  emis_paid: number;
  emis_total: number;
  outstanding: number;
  status: 'ACTIVE' | 'CLOSED' | 'PENDING';
  loan_account: string;
}

export interface LoanApplyResult {
  application_id: string;
  status: 'PENDING_VERIFICATION' | 'APPROVED';
  message: string;
  upi_intent_url?: string;
  phone_pe_url?: string;
  emi: number;
  total_payable: number;
}

function calcEMI(principal: number, annualRate: number, months: number): number {
  const r = annualRate / 100 / 12;
  return Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1));
}

// ── Service ──────────────────────────────────────────────────────────────────

export const loanService = {
  async getOffers(type?: LoanOffer['type']): Promise<LoanOffer[]> {
    const url = type ? `/v1/loans/offers?type=${type}` : '/v1/loans/offers';
    const { data: d } = await apiClient.get<LoanOffer[]>(url);
    return Array.isArray(d) ? d : [];
  },

  async getMyLoans(): Promise<LoanApplication[]> {
    const { data: d } = await apiClient.get<LoanApplication[]>('/v1/loans/my-loans');
    return Array.isArray(d) ? d : [];
  },

  async apply(payload: { offer_id: string; amount: number; tenure_months: number; rate: number }): Promise<LoanApplyResult> {
    const { data: d } = await apiClient.post<LoanApplyResult>('/v1/loans/apply', payload);
    if (!d?.application_id) {
      throw new Error('Loan application could not be submitted: server did not return an application ID.');
    }
    return d;
  },

  calcEMI,
};
