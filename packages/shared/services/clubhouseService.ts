import api from './apiClient';
import type {
  FlatTabAccount,
  GuestAccessPass,
  GuestPassQuote,
  IssueGuestPassesResponse,
  PosAuthorizationResponse,
  PosOrder,
  PosTabChallenge,
  TurnstileValidateResponse,
} from '@/types/clubhouse';

/** A flat found by tower and number at the clubhouse counter. */
export interface CounterFlat {
  flatId: number;
  towerBlock: string | null;
  flatNumber: string;
  unitCode: string;
}

export interface CounterCharge {
  societyId: number;
  flat: CounterFlat;
  terminalId: string;
  outletName: string;
  itemsSummary: string;
  amountPaise: number;
  /** PUSH_CHALLENGE asks the resident on their phone; PIN uses the flat's own tab PIN. */
  authMethod: 'PUSH_CHALLENGE' | 'PIN';
  pin?: string;
  /** The same id for a retry, so a charge is never taken twice. */
  clientTxUuid: string;
}

/** Parses "120", "120.50" or "₹ 1,200" into paise; null for anything else or zero. */
export function rupeesToPaise(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const paise = Math.round(Number(cleaned) * 100);
  return paise > 0 ? paise : null;
}

export function formatRupees(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export const clubhouseService = {
  async getFlatTabAccount(
    societyId: number,
    flatId: number,
    unitCode = `Unit ${flatId}`,
  ): Promise<FlatTabAccount> {
    const res = await api.get<FlatTabAccount>('/clubhouse/pos/account', {
      params: { societyId, flatId, unitCode },
    });
    return res.data;
  },

  async listPendingChallenges(societyId: number, flatId: number): Promise<PosTabChallenge[]> {
    const res = await api.get<PosTabChallenge[]>('/clubhouse/pos/challenges', {
      params: { societyId, flatId },
    });
    return res.data;
  },

  async resolveChallenge(
    challengeId: string,
    approvedBy: string,
    approve: boolean,
  ): Promise<PosAuthorizationResponse> {
    const res = await api.post<PosAuthorizationResponse>(
      `/clubhouse/pos/challenges/${challengeId}/approve`,
      { approvedBy, approve },
    );
    return res.data;
  },

  async listPosOrders(societyId: number): Promise<PosOrder[]> {
    const res = await api.get<PosOrder[]>('/clubhouse/pos/orders', { params: { societyId } });
    return res.data;
  },


  async quotePoolGuests(
    societyId: number,
    flatId: number,
    visitDate: string,
    guestCount: number,
  ): Promise<GuestPassQuote> {
    const res = await api.post<GuestPassQuote>('/clubhouse/passes/quote', {
      societyId,
      facilityCode: 'SWIMMING_POOL',
      flatId,
      visitDate,
      guestCount,
    });
    return res.data;
  },

  async issuePoolPasses(
    societyId: number,
    flatId: number,
    visitDate: string,
    guestNames: string[],
  ): Promise<IssueGuestPassesResponse> {
    const res = await api.post<IssueGuestPassesResponse>('/clubhouse/passes/issue', {
      societyId,
      facilityCode: 'SWIMMING_POOL',
      flatId,
      unitCode: `Tower A - ${flatId}`,
      visitDate,
      guestNames,
      paymentMode: 'FLAT_TAB',
    });
    return res.data;
  },

  async listPasses(societyId: number, flatId: number): Promise<GuestAccessPass[]> {
    const res = await api.get<GuestAccessPass[]>('/clubhouse/passes', {
      params: { societyId, flatId },
    });
    return res.data;
  },

  async cancelPass(passId: string): Promise<GuestAccessPass> {
    const res = await api.post<GuestAccessPass>(`/clubhouse/passes/${passId}/cancel`);
    return res.data;
  },

  /** Counter staff: find a flat in this society by tower and flat number. */
  async findCounterFlat(societyId: number, tower: string, flat: string): Promise<CounterFlat> {
    const res = await api.get<CounterFlat>('/clubhouse/pos/flat', {
      params: { societyId, tower: tower.trim(), flat: flat.trim() },
    });
    return res.data;
  },

  /** Counter staff: charge a flat's tab. The amount includes GST. */
  async chargeFlat(charge: CounterCharge): Promise<PosAuthorizationResponse> {
    const res = await api.post<PosAuthorizationResponse>('/clubhouse/pos/authorize', {
      societyId: charge.societyId,
      flatId: charge.flat.flatId,
      unitCode: charge.flat.unitCode,
      terminalId: charge.terminalId,
      outletName: charge.outletName,
      clientTxUuid: charge.clientTxUuid,
      itemsSummary: charge.itemsSummary,
      subtotalPaise: charge.amountPaise,
      gstPaise: 0,
      settlementMode: 'FLAT_TAB',
      authMethod: charge.authMethod,
      pin: charge.authMethod === 'PIN' ? charge.pin : undefined,
    });
    return res.data;
  },

  /** Counter staff: whether the resident has approved a charge sent to their phone. */
  async getChallenge(challengeId: string): Promise<PosTabChallenge> {
    const res = await api.get<PosTabChallenge>(`/clubhouse/pos/challenges/${encodeURIComponent(challengeId)}`);
    return res.data;
  },

  /** A resident sets their flat's 4-digit clubhouse tab PIN. */
  async setTabPin(societyId: number, flatId: number, pin: string): Promise<FlatTabAccount> {
    const res = await api.put<FlatTabAccount>('/clubhouse/pos/pin', { societyId, flatId, pin });
    return res.data;
  },

  async validateTurnstileQr(societyId: number, qrToken: string): Promise<TurnstileValidateResponse> {
    const res = await api.post<TurnstileValidateResponse>('/clubhouse/turnstile/validate', {
      societyId,
      facilityCode: 'SWIMMING_POOL',
      turnstileId: 'POOL-TURNSTILE-1',
      qrToken,
    });
    return res.data;
  },
};
