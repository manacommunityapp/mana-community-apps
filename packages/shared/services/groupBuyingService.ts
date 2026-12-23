import api from './apiClient';
import {
  GroupDeal,
  GroupOrder,
  DemandPool,
  CommunitySavings,
  JoinDealPayload,
  CreateDemandPayload,
  VendorOffer,
  VendorOfferScoring,
  BuyingGroup,
  OrderDispute,
  VerifyPickupResponse,
  CommunityAIQueryResponse,
  BuyAgainSuggestion,
  MonthlyBasket,
  FestivalCampaign,
} from '../types/groupBuying';

export function calculateVendorScore(
  offer: Omit<VendorOffer, 'scoring'>,
  demand: { expectedQuantity?: number; expectedQty?: number; preferredPriceMin?: number; preferredPriceMax?: number }
): VendorOfferScoring {
  const price = offer.pricePerUnit || offer.offeredPrice || 500;
  const pMin = demand.preferredPriceMin || 500;
  const pMax = demand.preferredPriceMax || 600;
  const expQty = demand.expectedQuantity || demand.expectedQty || 100;
  const moq = offer.moq || offer.minimumQty || 100;

  const targetAvg = (pMin + pMax) / 2;
  const priceRatio = targetAvg / price;
  const priceScore = Math.min(100, Math.max(0, Math.round(priceRatio * 85)));

  const vendorRatingScore = Math.round(((offer.vendorRating || 4.5) / 5.0) * 100);
  const fulfillmentRateScore = Math.round(offer.fulfillmentRate || 95);
  const onTimeRateScore = Math.round(offer.onTimeRate || 95);
  const lowCancellationScore = Math.round(Math.max(0, 100 - (offer.cancellationRate || 1) * 10));
  const lowDisputeScore = Math.round(Math.max(0, 100 - (offer.disputeRate || 0.5) * 20));
  const qualityScore = Math.round(((offer.qualityScore || 4.5) / 5.0) * 100);
  const moqFeasibility = moq <= expQty ? 100 : Math.max(20, Math.round((expQty / moq) * 100));
  const moqFeasibilityScore = moqFeasibility;

  const compositeScore = Math.round(
    priceScore * 0.30 +
    vendorRatingScore * 0.15 +
    fulfillmentRateScore * 0.15 +
    onTimeRateScore * 0.15 +
    lowCancellationScore * 0.10 +
    lowDisputeScore * 0.05 +
    qualityScore * 0.05 +
    moqFeasibilityScore * 0.05
  );

  const scoringHighlights: string[] = [];
  if (offer.isVerified || offer.vendorVerified) scoringHighlights.push('Verified Gold Partner');
  if ((offer.fulfillmentRate || 0) >= 98) scoringHighlights.push(`${offer.fulfillmentRate}% Fulfillment Record`);
  if ((offer.onTimeRate || 0) >= 95) scoringHighlights.push(`${offer.onTimeRate}% On-Time Delivery`);
  if ((offer.cancellationRate || 0) < 1) scoringHighlights.push('Zero/Low Cancellation Risk');
  if (moq <= expQty) scoringHighlights.push(`MOQ (${moq}) already met by pooled demand`);

  return {
    priceScore,
    vendorRatingScore,
    fulfillmentRateScore,
    onTimeRateScore,
    lowCancellationScore,
    lowDisputeScore,
    qualityScore,
    moqFeasibilityScore,
    compositeScore,
    isBestValue: false,
    scoringHighlights,
  };
}

export function rankVendorOffers(
  offers: Omit<VendorOffer, 'scoring'>[],
  demand: { expectedQuantity?: number; expectedQty?: number; preferredPriceMin?: number; preferredPriceMax?: number }
): VendorOffer[] {
  const scoredOffers: VendorOffer[] = offers.map(o => {
    const scoring = calculateVendorScore(o, demand);
    return {
      ...o,
      pricePerUnit: o.pricePerUnit || o.offeredPrice || 500,
      offeredPrice: o.offeredPrice || o.pricePerUnit || 500,
      moq: o.moq || o.minimumQty || 100,
      minimumQty: o.minimumQty || o.moq || 100,
      scoring,
    };
  });

  let bestIdx = 0;
  let maxScore = -1;
  scoredOffers.forEach((o, idx) => {
    if (o.scoring && o.scoring.compositeScore > maxScore) {
      maxScore = o.scoring.compositeScore;
      bestIdx = idx;
    }
  });

  if (scoredOffers[bestIdx] && scoredOffers[bestIdx].scoring) {
    scoredOffers[bestIdx].scoring!.isBestValue = true;
    scoredOffers[bestIdx].isBestValue = true;
  }

  return scoredOffers.sort((a, b) => (b.scoring?.compositeScore ?? 0) - (a.scoring?.compositeScore ?? 0));
}

function mapBackendDealToGroupDeal(raw: any): GroupDeal {
  const deal = Array.isArray(raw) ? raw[0] : (raw?.data ?? raw);
  if (!deal) return {} as GroupDeal;
  const tiers = (deal.priceTiers || []).map((t: any) => ({
    id: t.id ? String(t.id) : undefined,
    minQuantity: t.minQty || t.minQuantity || 1,
    minQty: t.minQty || t.minQuantity || 1,
    maxQty: t.maxQty,
    discountPercent: t.discountPercent || 0,
    pricePerUnit: t.price || t.pricePerUnit || 0,
    price: t.price || t.pricePerUnit || 0,
    description: t.label || t.description || '',
    label: t.label || `${t.minQty || 1}+ units`,
    status: t.isCurrentTier ? 'UNLOCKED' : (t.isNextTier ? 'NEXT' : 'LOCKED'),
    isCurrentTier: t.isCurrentTier,
    isNextTier: t.isNextTier,
    unitsToUnlock: t.unitsToUnlock,
    savingsVsMrp: t.savingsVsMrp,
  }));

  return {
    id: String(deal.id),
    title: deal.title,
    description: deal.description || '',
    category: deal.category || 'GROCERIES',
    subCategory: deal.subCategory,
    imageUrl: deal.imageUrl || 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=800&auto=format&fit=crop&q=80',
    productName: deal.title,
    unit: 'Unit',
    originalPrice: deal.mrp || deal.standardPrice || 0,
    mrp: deal.mrp || deal.standardPrice || 0,
    standardPrice: deal.standardPrice || deal.mrp || 0,
    currentTierPrice: deal.currentTierPrice || deal.currentPrice || 0,
    currentPrice: deal.currentPrice || deal.currentTierPrice || 0,
    lowestPrice: deal.nextTierPrice || deal.currentPrice || 0,
    targetQuantity: deal.targetQty || 100,
    targetQty: deal.targetQty || 100,
    currentQuantity: deal.committedQty || 0,
    committedQty: deal.committedQty || 0,
    minCommitmentQty: 1,
    maxCommitmentQty: 10,
    joinedCount: deal.currentParticipants || 0,
    currentParticipants: deal.currentParticipants || 0,
    targetParticipants: deal.targetParticipants || 100,
    savingsSoFar: Math.max(0, ((deal.mrp || deal.standardPrice || 0) - (deal.currentTierPrice || deal.currentPrice || 0)) * (deal.committedQty || 0)),
    status: deal.dealStatus || 'ACTIVE',
    dealStatus: deal.dealStatus || 'OPEN',
    startDate: deal.createdAt || new Date().toISOString(),
    endDate: deal.dealEndsAt || new Date().toISOString(),
    deliveryDate: deal.pickupDate || new Date().toISOString(),
    pickupLocation: deal.pickupPoint || 'Clubhouse Desk',
    pickupPoint: deal.pickupPoint || 'Clubhouse Desk',
    pickupDate: deal.pickupDate,
    pickupSlots: deal.pickupSlots || ['Morning (9 AM - 12 PM)', 'Evening (4 PM - 7 PM)'],
    vendorName: deal.vendor || deal.vendorName || 'Community Vendor',
    vendor: deal.vendor || deal.vendorName || 'Community Vendor',
    vendorRating: deal.vendorRating || 4.8,
    vendorVerified: deal.vendorVerified ?? true,
    vendorId: deal.vendorId || 'vendor-1',
    pricingModel: deal.pricingModel || 'THRESHOLD',
    paymentType: deal.paymentType || 'ONLINE_ONLY',
    fulfillmentType: deal.fulfillmentType || 'BOTH',
    inventoryRemaining: deal.inventoryRemaining ?? 50,
    moqLabel: deal.moqLabel || `Min ${deal.targetQty || 50} units`,
    nextTierUnitsNeeded: deal.nextTierUnitsNeeded || 0,
    daysLeft: deal.daysLeft || 5,
    nextTierPrice: deal.nextTierPrice,
    dealEndsAt: deal.dealEndsAt || '',
    isTrending: deal.isTrending ?? false,
    isFestivalDeal: deal.isFestivalDeal ?? false,
    isEndingSoon: deal.isEndingSoon ?? false,
    isAlmostUnlocked: deal.isAlmostUnlocked ?? false,
    tiers,
    priceTiers: tiers,
    highlights: ['Bulk Community Price Drop Protection', 'Direct Sourced & Verified Quality', 'Full Escrow & Doorstep OTP Handover'],
    termsAndConditions: ['Doorstep delivery or Clubhouse Hub pickup', 'Automated refunds for newly unlocked tiers'],
  };
}

function mapBackendOrderToGroupOrder(o: any): GroupOrder {
  if (!o?.id && !o?.orderNumber) throw new Error('Order response has no server order ID.');
  if (!o?.status) throw new Error('Order response has no confirmed status.');
  return {
    id: o.orderNumber || String(o.id),
    dealId: String(o.dealId || o.id),
    dealTitle: o.dealTitle || 'Group Buy Item',
    title: o.dealTitle || 'Group Buy Item',
    productName: o.dealTitle || 'Group Buy Item',
    imageUrl: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=800&auto=format&fit=crop&q=80',
    quantity: o.quantity || 1,
    qty: o.quantity || 1,
    unit: 'Unit',
    committedPrice: o.unitPrice || 0,
    unitPrice: o.unitPrice || 0,
    finalPrice: o.unitPrice || 0,
    totalCommittedAmount: o.totalAmount || 0,
    total: o.totalAmount || 0,
    finalAmount: o.totalAmount || 0,
    savings: o.savingsAmount || 0,
    status: o.status,
    joinedAt: o.createdAt,
    createdAt: o.createdAt,
    pickupLocation: o.pickupPoint || o.deliveryAddress || 'Clubhouse Desk',
    pickupPoint: o.pickupPoint || 'Clubhouse Desk',
    pickupOtp: o.pickupOtp,
    deliveryOtp: o.deliveryOtp,
    pickupQrCode: o.qrToken,
    qrCode: o.qrToken,
    qrToken: o.qrToken,
    pickupDate: o.pickupDate ? String(o.pickupDate).split('T')[0] : undefined,
    pickupSlot: o.pickupSlot,
    deliveryAddress: o.deliveryAddress,
    deliveryPartnerName: o.deliveryPartnerName,
    deliveryPartnerPhone: o.deliveryPartnerPhone,
    trackingNumber: o.trackingNumber,
    paymentMethod: o.paymentMethod || 'UPI',
    paymentStatus: o.paymentStatus,
    refundAmount: o.refundAmount,
    refundReason: o.refundReason,
    tierPriceRefundAmount: o.tierPriceRefundAmount,
    commerceOrderId: o.commerceOrderId,
    authorizedCollectors: o.collectorName ? [
      {
        id: String(o.collectorId || ''),
        name: o.collectorName,
        relationship: o.collectorRelation,
        authPin: o.collectorPin,
        expiresAt: o.collectorExpiresAt,
      }
    ] : [],
  };
}

export const groupBuyingService = {
  getDeals: async (filters?: any): Promise<GroupDeal[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/deals');
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        let list = res.data.map(mapBackendDealToGroupDeal);
        if (filters && typeof filters === 'object') {
          if (filters.category && filters.category !== 'ALL') {
            list = list.filter(d => d.category === filters.category);
          }
          if (filters.status && filters.status !== 'ALL') {
            list = list.filter(d => d.status === filters.status || d.dealStatus === filters.status);
          }
          if (filters.search) {
            const q = filters.search.toLowerCase();
            list = list.filter(d => d.title.toLowerCase().includes(q) || d.productName.toLowerCase().includes(q));
          }
        }
        return list;
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  getFestivalCategories: async (): Promise<string[]> => {
    throw new Error('Festival categories are not available from the backend.');
  },

  getFestivalDeals: async (): Promise<GroupDeal[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/deals/festival');
      if (res.data && Array.isArray(res.data)) {
        return res.data.map(mapBackendDealToGroupDeal);
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  getAlmostUnlockedDeals: async (): Promise<GroupDeal[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/deals/almost-unlocked');
      if (res.data && Array.isArray(res.data)) {
        return res.data.map(mapBackendDealToGroupDeal);
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  getDealById: async (dealId: string): Promise<GroupDeal | null> => {
    try {
      const res = await api.get<any>(`/group-buying/deals/${dealId}`);
      if (res.data) {
        return mapBackendDealToGroupDeal(res.data);
      }
    } catch (err) {
      throw err;
    }
    return null;
  },

  joinDeal: async (arg1: any, arg2?: any, arg3?: any): Promise<GroupOrder> => {
    const payload: JoinDealPayload = typeof arg1 === 'string'
      ? { dealId: arg1, quantity: arg2 || 1, paymentMethod: arg3 || 'UPI' }
      : arg1;

    const res = await api.post<any>(`/group-buying/deals/${payload.dealId}/join`, {
      quantity: payload.quantity || 1,
      paymentType: payload.paymentMethod || 'UPI',
      deliveryAddress: payload.deliveryAddress || 'Clubhouse',
      specialNotes: payload.specialNotes,
    });
    return mapBackendOrderToGroupOrder(res.data);
  },

  checkoutGroupBuy: async (arg1: any, arg2?: any, arg3?: any): Promise<GroupOrder> => {
    const payload: JoinDealPayload = typeof arg1 === 'string'
      ? { dealId: arg1, quantity: arg2 || 1, paymentMethod: arg3 || 'UPI' }
      : arg1;

    const res = await api.post<any>(`/group-buying/deals/${payload.dealId}/checkout`, {
      quantity: payload.quantity || 1,
      paymentMethod: payload.paymentMethod || 'UPI',
      deliveryAddressOrPickup: payload.deliverySlot || 'Clubhouse Hub',
      specialNotes: payload.deliverySlot,
    });
    return mapBackendOrderToGroupOrder(res.data);
  },

  payOrder: async (orderNumber: string, payload: { paymentMethod: string; amount: number; transactionId?: string }) => {
    const res = await api.post<any>(`/group-buying/orders/${orderNumber}/pay`, payload);
    return res.data;
  },

  cancelOrder: async (orderNumber: string, reason: string): Promise<GroupOrder> => {
    const res = await api.post<any>(`/group-buying/orders/${orderNumber}/cancel`, { reason });
    return mapBackendOrderToGroupOrder(res.data);
  },

  getUserOrders: async (): Promise<GroupOrder[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/my-orders');
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map(mapBackendOrderToGroupOrder);
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  getMyOrders: async (): Promise<GroupOrder[]> => {
    return groupBuyingService.getUserOrders();
  },

  getOrderById: async (orderId: string): Promise<GroupOrder | null> => {
    const orders = await groupBuyingService.getUserOrders();
    return orders.find(o => o.id === orderId) || null;
  },

  getVendorOrders: async (): Promise<GroupOrder[]> => {
    const res = await api.get<any[]>('/group-buying/vendor/orders');
    return (res.data || []).map(mapBackendOrderToGroupOrder);
  },

  updateFulfillment: async (orderNumber: string, payload: {
    status: string;
    deliveryPartnerName?: string;
    deliveryPartnerPhone?: string;
    trackingNumber?: string;
    estimatedDeliveryTime?: string;
    notes?: string;
  }): Promise<GroupOrder> => {
    const res = await api.patch<any>(`/group-buying/vendor/orders/${orderNumber}/fulfillment`, payload);
    return mapBackendOrderToGroupOrder(res.data);
  },

  verifyDeliveryOtp: async (payload: { orderNumber: string; deliveryOtp: string; residentFlat?: string }): Promise<GroupOrder> => {
    const res = await api.post<any>('/group-buying/vendor/orders/verify-delivery', payload);
    return mapBackendOrderToGroupOrder(res.data);
  },

  getVendorSettlements: async () => {
    const res = await api.get<any[]>('/group-buying/vendor/settlements');
    return res.data;
  },

  generateDealSettlement: async (dealId: number | string) => {
    const res = await api.post<any>(`/group-buying/vendor/settlements/deal/${dealId}/generate`, {});
    return res.data;
  },

  payoutSettlement: async (settlementId: number | string, payoutReference?: string) => {
    const res = await api.post<any>(`/group-buying/vendor/settlements/${settlementId}/payout`, null, {
      params: { payoutReference },
    });
    return res.data;
  },

  verifyPickupPass: async (qrOrOtp: string): Promise<VerifyPickupResponse> => {
    try {
      const res = await api.post<any>('/group-buying/orders/verify-pickup', {
        qrToken: qrOrOtp,
        orderNumber: qrOrOtp,
      });
      return {
        success: res.data?.valid === true || res.data?.success === true,
        message: res.data?.message || 'Pickup verified successfully',
        order: res.data?.order ? mapBackendOrderToGroupOrder(res.data.order) : undefined,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.response?.data?.message || 'Invalid OTP or QR token',
      };
    }
  },

  /** The server makes and stores the PIN; clubhouse staff check it with verify-pickup. One collector per order. */
  authorizeCollector: async (orderNumber: string, payload: { name: string; relationship?: string; phone?: string }) => {
    const res = await api.post<any>(`/group-buying/orders/${encodeURIComponent(orderNumber)}/authorize-collector`, {
      ...payload,
      relation: payload.relationship,
    });
    return res.data as { orderNumber: string; collectorName: string; collectorRelation?: string; collectorPin: string; authorizedAt?: string };
  },

  raiseOrderDispute: async (payload: any): Promise<OrderDispute> => {
    const res = await api.post<any>('/group-buying/disputes', payload);
    return {
      id: String(res.data.id),
      orderId: res.data.orderId,
      reason: res.data.reason,
      claimAmount: res.data.claimAmount,
      description: res.data.description,
      requestedResolution: res.data.requestedResolution,
      status: res.data.status,
      createdAt: res.data.createdAt,
    };
  },

  getUserDisputes: async (): Promise<OrderDispute[]> => {
    const res = await api.get<any[]>('/group-buying/disputes');
    return (res.data || []).map((d: any) => ({
      id: String(d.id),
      orderId: d.orderId,
      reason: d.reason,
      claimAmount: d.claimAmount,
      description: d.description,
      requestedResolution: d.requestedResolution,
      status: d.status,
      createdAt: d.createdAt,
    }));
  },

  submitOrderReview: async (payload: any): Promise<any> => {
    const res = await api.post<any>('/group-buying/reviews', payload);
    return res.data;
  },

  getBuyingGroups: async (): Promise<BuyingGroup[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/tower-groups');
      if (res.data && Array.isArray(res.data)) {
        return res.data.map((g: any) => ({
          id: String(g.id),
          name: g.name,
          tower: g.tower || g.towerName || g.name,
          block: g.block || g.tower || 'Block A',
          isMember: g.isMember ?? g.isJoined ?? false,
          description: g.description || 'Community Tower Collective',
          totalSaved: g.totalSaved || g.totalSavingsAmount || 0,
          totalSavings: g.totalSaved || g.totalSavingsAmount || 0,
          leaderName: g.leaderName || 'Community Lead',
          leaderFlat: g.leaderFlat || '',
          memberCount: g.memberCount || g.membersCount || 1,
          activeDealsCount: g.activeDealsCount || 0,
        }));
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  joinBuyingGroup: async (groupId: string): Promise<BuyingGroup> => {
    const res = await api.post<any>(`/group-buying/tower-groups/${encodeURIComponent(groupId)}/join`);
    const g = res.data;
    return {
      id: String(g.id),
      name: g.name,
      tower: g.tower || g.towerName || g.name,
      block: g.block || g.tower || 'Block A',
      isMember: g.isMember ?? g.isJoined ?? true,
      description: g.description || 'Community Tower Collective',
      totalSaved: g.totalSaved || g.totalSavingsAmount || 0,
      totalSavings: g.totalSaved || g.totalSavingsAmount || 0,
      leaderName: g.leaderName || 'Community Lead',
      leaderFlat: g.leaderFlat || '',
      memberCount: g.memberCount || g.membersCount || 1,
      activeDealsCount: g.activeDealsCount || 0,
    };
  },

  getFestivalCampaigns: async (): Promise<FestivalCampaign[]> => {
    const res = await api.get<FestivalCampaign[]>('/group-buying/festival-campaigns');
    return Array.isArray(res.data) ? res.data : [];
  },

  getMonthlyBaskets: async (): Promise<MonthlyBasket[]> => {
    const res = await api.get<MonthlyBasket[]>('/group-buying/baskets');
    return Array.isArray(res.data) ? res.data : [];
  },

  joinBasket: async (basketId: string): Promise<{ success: boolean }> => {
    await api.post(`/group-buying/baskets/${encodeURIComponent(basketId)}/join`);
    return { success: true };
  },

  getBuyAgainSuggestions: async (): Promise<BuyAgainSuggestion[]> => {
    const res = await api.get<BuyAgainSuggestion[]>('/group-buying/buy-again');
    return Array.isArray(res.data) ? res.data : [];
  },

  askCommunityAI: async (query: string): Promise<CommunityAIQueryResponse> => {
    try {
      const res = await api.post<any>('/group-buying/ai-query', { query });
      return {
        answer: res.data.answer,
        action: res.data.action,
        matchedDeals: (res.data.matchedDeals || []).map(mapBackendDealToGroupDeal),
        matchedDemands: res.data.matchedDemands || [],
        confidence: res.data.confidence || 0.95,
      };
    } catch (error) { throw error; }
  },

  getDemands: async (): Promise<DemandPool[]> => {
    try {
      const res = await api.get<any[]>('/group-buying/demand');
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        return res.data.map((d: any) => ({
          id: String(d.id),
          title: d.title,
          productName: d.title,
          category: d.category || 'GROCERIES',
          description: d.description || '',
          imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&auto=format&fit=crop&q=80',
          interestedResidents: d.interestedResidents || 1,
          expectedQty: d.expectedQty || 10,
          expectedQuantity: d.expectedQty || 10,
          targetQuantity: 50,
          targetUpvotes: 25,
          upvotes: d.upvotes || 1,
          hasUpvoted: d.hasUpvoted ?? false,
          preferredPriceMin: d.preferredPriceMin || 100,
          preferredPriceMax: d.preferredPriceMax || 500,
          preferredBrand: d.preferredBrand,
          preferredBrands: d.preferredBrand ? [d.preferredBrand] : [],
          suggestedBy: d.suggestedBy || 'Community Resident',
          suggestedAt: d.createdAt || new Date().toISOString(),
          status: d.status || 'OPEN',
          vendorOffers: (d.vendorOffers || []).map((o: any) => ({
            id: String(o.id),
            demandId: String(d.id),
            vendorId: String(o.vendorId || 'vnd-1'),
            vendorName: o.vendorName,
            vendorRating: o.vendorRating || 4.8,
            isVerified: o.vendorVerified ?? true,
            vendorVerified: o.vendorVerified ?? true,
            pricePerUnit: o.offeredPrice,
            offeredPrice: o.offeredPrice,
            moq: o.minimumQty || 50,
            minimumQty: o.minimumQty || 50,
            estimatedDeliveryDays: 3,
            deliveryDate: o.deliveryDate || '2026-10-15',
            notes: o.terms || '',
            terms: o.terms || '',
            createdAt: o.createdAt || new Date().toISOString(),
            status: o.status || 'PENDING',
            fulfillmentRate: 99.0,
            onTimeRate: 98.0,
            cancellationRate: 0.2,
            disputeRate: 0.1,
            qualityScore: 4.9,
          })),
        }));
      }
    } catch (err) {
      throw err;
    }
    return [];
  },

  getDemandBoard: async (): Promise<DemandPool[]> => {
    return groupBuyingService.getDemands();
  },

  getDemandById: async (demandId: string): Promise<DemandPool | null> => {
    const demands = await groupBuyingService.getDemands();
    return demands.find(d => d.id === demandId) || null;
  },

  createDemand: async (payload: CreateDemandPayload): Promise<DemandPool> => {
    const res = await api.post<any>('/group-buying/demand', {
      title: payload.productName || payload.title || 'Community Request',
      category: payload.category || 'GROCERIES',
      description: payload.description,
      expectedQty: payload.expectedQuantity || payload.expectedQty || 10,
      preferredPriceMin: payload.preferredPriceMin,
      preferredPriceMax: payload.preferredPriceMax,
      preferredBrand: payload.preferredBrand || (payload.preferredBrands ? payload.preferredBrands[0] : undefined),
    });
    return {
      id: String(res.data.id),
      title: res.data.title,
      productName: res.data.title,
      category: res.data.category,
      description: res.data.description,
      imageUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&auto=format&fit=crop&q=80',
      interestedResidents: res.data.interestedResidents || 1,
      expectedQty: res.data.expectedQty || 10,
      expectedQuantity: res.data.expectedQty || 10,
      targetQuantity: 50,
      targetUpvotes: 25,
      upvotes: res.data.upvotes || 1,
      hasUpvoted: true,
      preferredPriceMin: res.data.preferredPriceMin,
      preferredPriceMax: res.data.preferredPriceMax,
      preferredBrand: res.data.preferredBrand,
      preferredBrands: res.data.preferredBrand ? [res.data.preferredBrand] : [],
      suggestedBy: res.data.suggestedBy || 'You',
      suggestedAt: res.data.createdAt || new Date().toISOString(),
      status: res.data.status || 'OPEN',
      vendorOffers: [],
    };
  },

  upvoteDemand: async (demandId: string): Promise<void> => {
    await api.post(`/group-buying/demand/${demandId}/upvote`, {});
  },

  submitVendorOffer: async (demandId: string | number, payload: {
    offeredPrice: number;
    minimumQty: number;
    maximumQty?: number;
    deliveryDate?: string;
    terms?: string;
  }) => {
    const res = await api.post<any>(`/group-buying/demand/${demandId}/offers`, payload);
    return res.data;
  },

  acceptVendorOffer: async (demandId: string, offerId: string): Promise<GroupDeal> => {
    const res = await api.post<any>(`/group-buying/demand/${demandId}/offers/${offerId}/accept`, {});
    return mapBackendDealToGroupDeal(res.data);
  },

  getCommunitySavings: async (): Promise<CommunitySavings> => {
    const res = await api.get<any>('/group-buying/community-savings');
    const d = res.data ?? {};
    const totalSavedAllTime = d.totalSavedAllTime ?? 0;
    const totalSavedThisMonth = d.totalSavedThisMonth ?? d.thisMonthSaved ?? 0;
    const totalOrders = d.totalOrders ?? 0;
    const activeDeals = d.activeDeals ?? 0;
    const avgSavingPerOrder = d.avgSavingPerOrder ?? 0;
    const totalKgsBought = d.totalKgsBought ?? 0;
    return {
      totalSavedAllTime,
      totalOrdersAllTime: d.totalOrdersAllTime ?? totalOrders,
      activeParticipants: d.activeParticipants ?? 0,
      thisMonthSaved: totalSavedThisMonth,
      totalSavedThisMonth,
      totalOrders,
      activeDeals,
      avgSavingPerOrder,
      totalKgsBought,
      monthlyBuyingPower: d.monthlyBuyingPower ?? {
        totalSaved: totalSavedThisMonth,
        totalOrders,
        activeDeals,
        totalKgBought: totalKgsBought,
        avgSavingPerOrder,
        topSavingCategory: d.topSavingCategory ?? '—',
        collectiveDiscountPercent: d.collectiveDiscountPercent ?? 0,
        heroMilestoneText: totalSavedAllTime > 0
          ? `Your community saved ₹${totalSavedAllTime.toLocaleString('en-IN')} through collective purchasing.`
          : 'No community savings recorded yet.',
      },
      topDealsThisMonth: Array.isArray(d.topDealsThisMonth)
        ? d.topDealsThisMonth
        : (d.topCategories || []).map((c: any) => ({
            dealTitle: c.category,
            savings: c.saved ?? 0,
            participants: c.participants ?? 0,
          })),
      towerLeaderboard: Array.isArray(d.towerLeaderboard) ? d.towerLeaderboard : [],
    };
  },
};
