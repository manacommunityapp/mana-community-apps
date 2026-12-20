import api from './apiClient';
import type {
  CommunityOffer,
  CommerceCategory,
  BusinessPartner,
  UserOfferClaim,
  CommunityDemandPool,
  CommunityCoupon,
  CouponValidationResult,
  QrVerificationResult,
  SettlementBatch,
} from '@/types/offers';

// ── Fallback Mock Datasets for High Reliability ─────────────────────────
// ── Service Implementation ──────────────────────────────────────────────
const inCategory = (item: { categoryCode?: string; categoryName: string }, category?: string) =>
  !category || category === 'ALL' ||
  item.categoryCode === category || item.categoryName.toLowerCase().includes(category.toLowerCase());

/** Every answer here comes from the server: no offer, voucher or discount is ever made up on the phone. */
export const offersService = {
  // Categories
  async getCategories(): Promise<CommerceCategory[]> {
    const res = await api.get<CommerceCategory[]>('/offers/categories');
    return res.data ?? [];
  },

  // Offers
  async getOffers(category?: string): Promise<CommunityOffer[]> {
    const res = await api.get<CommunityOffer[]>('/offers', { params: { category } });
    return (res.data ?? []).filter(o => inCategory(o, category));
  },

  // Claiming
  async claimOffer(offerId: string): Promise<UserOfferClaim> {
    const res = await api.post<UserOfferClaim>(`/offers/${offerId}/claim`);
    return res.data;
  },

  async getMyClaims(): Promise<UserOfferClaim[]> {
    const res = await api.get<UserOfferClaim[]>('/offers/my-claims');
    return res.data ?? [];
  },

  async redeemVoucher(claimId: string, counterPin?: string): Promise<UserOfferClaim> {
    const res = await api.post<UserOfferClaim>(`/offers/claims/${claimId}/redeem`, { counterPin });
    return res.data;
  },

  // Bulk Demand Pools
  async getDemandPools(): Promise<CommunityDemandPool[]> {
    const res = await api.get<CommunityDemandPool[]>('/offers/demand');
    return res.data ?? [];
  },

  async supportDemandPool(poolId: string): Promise<void> {
    await api.post(`/offers/demand/${poolId}/join`);
  },

  async createDemandPool(data: Partial<CommunityDemandPool>): Promise<CommunityDemandPool> {
    const res = await api.post<CommunityDemandPool>('/offers/demand', data);
    return res.data;
  },

  // Verified Business Partners Directory
  async getBusinesses(category?: string, search?: string): Promise<BusinessPartner[]> {
    const res = await api.get<BusinessPartner[]>('/offers/businesses', { params: { category, search } });
    const found = (res.data ?? []).filter(b => inCategory(b, category));
    if (!search) return found;
    const q = search.toLowerCase();
    return found.filter(b => b.name.toLowerCase().includes(q) || b.tagline?.toLowerCase().includes(q) || b.tags?.some(t => t.toLowerCase().includes(q)));
  },

  async getBusinessDetails(id: string): Promise<BusinessPartner | undefined> {
    const res = await api.get<BusinessPartner>(`/offers/businesses/${id}`);
    return res.data;
  },

  // ── Coupons & Vouchers ──────────────────────────────────────────────
  async getCoupons(_businessId?: string): Promise<CommunityCoupon[]> {
    const res = await api.get<CommunityCoupon[]>('/offers/coupons');
    return res.data ?? [];
  },

  async validateCoupon(code: string, orderAmount: number, residentUserId?: string): Promise<CouponValidationResult> {
    const res = await api.post<CouponValidationResult>('/offers/coupons/validate', { code, orderAmount, residentUserId });
    return res.data;
  },

  // ── QR Verification ──────────────────────────────────────────────────
  async verifyQr(codeOrQr: string): Promise<QrVerificationResult> {
    const res = await api.post<QrVerificationResult>('/offers/deals/qr/verify', {
      qrPayload: codeOrQr,
      redemptionCode: codeOrQr,
    });
    return res.data;
  },

  // ── Settlements ──────────────────────────────────────────────────────
  async getSettlements(_businessId?: string): Promise<SettlementBatch[]> {
    const res = await api.get<SettlementBatch[]>('/offers/settlements');
    return res.data ?? [];
  },
};
