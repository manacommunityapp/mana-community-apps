import { apiClient } from './apiClient';
import type { VendorStaffMembership } from '@/utils/vendorAccess';
import type {
  VendorCapabilityDto,
  VendorDocumentDto,
  UploadVendorDocumentRequest,
  FulfilmentGroupDto,
  RecordWeightRequest,
  WeightAdjustmentDto,
} from '@/types/freshVendor';

export interface ProductionBatchRequest {
  productId?: string;
  productName?: string;
  batchNumber?: string;
  batchQuantity?: number;
  storageTempCelsius?: number;
  notes?: string;
  // Legacy UI fields kept optional until all callers migrate
  recipeName?: string;
  batchCode?: string;
  inputQty?: string;
  outputQty?: string;
  yieldPct?: string;
  temp?: string;
}

export interface FreshProductionBatchDto {
  id: number;
  batchNumber: string;
  productId: string;
  productName: string;
  vendorId: string;
  vmsVendorId?: number | null;
  productionDate: string;
  batchQuantity: number;
  storageTempCelsius?: number | null;
  batchStatus: 'PLANNED' | 'IN_PRODUCTION' | 'QC_PENDING' | 'RELEASED' | 'REJECTED' | 'EXPIRED' | string;
  expiryDateTime?: string;
  releasedAt?: string | null;
  releasedBy?: string | null;
  notes?: string | null;
}

export interface BatchReleasePayload {
  inspectorName?: string;
  coreTemperature: number;
  sensoryCheckPassed: boolean;
  sealCheckPassed: boolean;
  phValue?: number;
  decision: 'RELEASE' | 'QUARANTINE';
  notes?: string;
}

export interface VendorDelivery {
  groupId: number;
  orderId: number;
  orderNumber: string;
  vendorName: string | null;
  customerName: string | null;
  address: string | null;
  slot: string | null;
  instructions: string | null;
  items: string;
  /** Set only for cash on delivery. */
  cashToCollect: number | null;
  status: 'CREATED' | 'ASSIGNED' | 'PICKED' | 'PACKED' | 'DISPATCHED' | 'DELIVERED';
  handoverLocked: boolean;
}

export const freshVendorService = {
  getMyMemberships: async (): Promise<VendorStaffMembership[]> => {
    const res = await apiClient.get<VendorStaffMembership[]>('/v1/fresh/vendor/my-memberships');
    return Array.isArray(res.data) ? res.data : [];
  },

  getVendorCapabilities: async (vendorId: number): Promise<VendorCapabilityDto[]> => {
    const res = await apiClient.get<VendorCapabilityDto[]>(`/v1/fresh/vendor/capabilities?vendorId=${vendorId}`);
    return res.data;
  },

  getVendorDocuments: async (vendorId: number): Promise<VendorDocumentDto[]> => {
    const res = await apiClient.get<VendorDocumentDto[]>(`/v1/fresh/vendor/documents?vendorId=${vendorId}`);
    return res.data;
  },

  uploadVendorDocument: async (data: UploadVendorDocumentRequest): Promise<VendorDocumentDto> => {
    const res = await apiClient.post<VendorDocumentDto>('/v1/fresh/vendor/documents', data);
    return res.data;
  },

  /** Today's deliveries for the vendors the signed-in person works for. */
  getMyDeliveries: async (): Promise<VendorDelivery[]> => {
    const res = await apiClient.get<VendorDelivery[]>('/v1/fresh/fulfilment/my-deliveries');
    return res.data;
  },

  getVendorFulfilmentGroups: async (vendorId: number): Promise<FulfilmentGroupDto[]> => {
    const res = await apiClient.get<FulfilmentGroupDto[]>(`/v1/fresh/fulfilment/vendors/${vendorId}/groups`);
    return res.data;
  },

  verifyHandover: async (groupId: number, otp: string, qrCodeToken?: string): Promise<FulfilmentGroupDto> => {
    const res = await apiClient.post<FulfilmentGroupDto>(`/v1/fresh/fulfilment/groups/${groupId}/verify-handover`, {
      otp,
      qrCodeToken,
    });
    return res.data;
  },

  recordActualWeight: async (data: RecordWeightRequest): Promise<WeightAdjustmentDto> => {
    const res = await apiClient.post<WeightAdjustmentDto>('/v1/fresh/weight/adjust', data);
    return res.data;
  },

  getDailyManifest: async (vendorId?: string | number, date?: string): Promise<any> => {
    const params = new URLSearchParams();
    if (vendorId != null && String(vendorId).trim() !== '') params.set('vendorId', String(vendorId));
    if (date) params.set('date', date);
    const qs = params.toString();
    const res = await apiClient.get(`/v1/vendor/production-manifest${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  getProductionCapacity: async (vendorId?: string | number, date?: string): Promise<any> => {
    const params = new URLSearchParams();
    if (vendorId != null && String(vendorId).trim() !== '') params.set('vendorId', String(vendorId));
    if (date) params.set('date', date);
    const qs = params.toString();
    const res = await apiClient.get(`/v1/vendor/production-capacity${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  /** Today's production batches for the Fresh vendor(s) the signed-in user works for. */
  getMyProductionBatches: async (date?: string): Promise<FreshProductionBatchDto[]> => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    const res = await apiClient.get<FreshProductionBatchDto[]>(`/v1/vendor/batches${qs}`);
    return res.data ?? [];
  },

  createProductionBatch: async (data: ProductionBatchRequest): Promise<FreshProductionBatchDto> => {
    const res = await apiClient.post<FreshProductionBatchDto>('/v1/vendor/batches', data);
    return res.data;
  },

  releaseBatchQc: async (batchNumber: string, payload: BatchReleasePayload): Promise<any> => {
    const res = await apiClient.post(`/v1/vendor/batches/${batchNumber}/release`, payload);
    return res.data;
  },

  // ── Unified Storefront, Serviceability & Checkout ──────────────────
  getStorefrontCatalog: async (communityId?: number, category?: string, search?: string): Promise<any[]> => {
    const params = new URLSearchParams();
    if (communityId) params.append('communityId', String(communityId));
    if (category && category !== 'ALL') params.append('category', category);
    if (search) params.append('search', search);
    const qs = params.toString();
    const res = await apiClient.get<any[]>(`/v1/fresh/storefront/catalog${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  checkoutStorefront: async (payload: {
    communityId?: number;
    items: { vendorProductId: number; skuId: string; quantity: number }[];
    deliveryAddress: string;
    deliverySlot: string;
    paymentMethod?: string;
  }): Promise<any> => {
    const res = await apiClient.post('/v1/fresh/storefront/checkout', payload);
    return res.data;
  },

  initiateCommercePayment: async (orderNumber: string): Promise<{
    orderNumber: string;
    razorpayOrderId: string;
    amount: number;
    currency: string;
    keyId: string;
    description: string;
  }> => {
    const res = await apiClient.post(`/commerce/orders/${orderNumber}/pay/initiate`, {});
    return res.data;
  },

  verifyCommercePayment: async (
    orderNumber: string,
    payload: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
  ): Promise<any> => {
    const res = await apiClient.post(`/commerce/orders/${orderNumber}/pay/verify`, payload);
    return res.data;
  },

  getMyStorefrontOrders: async (): Promise<any[]> => {
    const res = await apiClient.get<any[]>('/v1/fresh/storefront/orders');
    return res.data;
  },

  getStorefrontOrderDetail: async (orderId: number): Promise<any> => {
    const res = await apiClient.get<any>(`/v1/fresh/storefront/orders/${orderId}`);
    return res.data;
  },

  cancelStorefrontOrder: async (orderId: number, reason?: string): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/storefront/orders/${orderId}/cancel`, reason ? { reason } : {});
    return res.data;
  },

  resolveServiceability: async (postalCode?: string, communityId?: number): Promise<any> => {
    const params = new URLSearchParams();
    if (postalCode) params.append('postalCode', postalCode);
    if (communityId) params.append('communityId', String(communityId));
    const qs = params.toString();
    const res = await apiClient.get<any>(`/v1/fresh/serviceability${qs ? `?${qs}` : ''}`);
    return res.data;
  },

  // ── Substitutions & Delivery Lifecycle ─────────────────────────────
  getMyPendingSubstitutions: async (): Promise<any[]> => {
    const res = await apiClient.get<any[]>('/v1/fresh/substitutions/my-pending');
    return res.data;
  },

  respondToSubstitutionOffer: async (offerRef: string, decision: 'ACCEPT' | 'CANCEL_ITEM' | 'FULL_REFUND'): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/substitutions/${offerRef}/respond`, { decision });
    return res.data;
  },

  markDeliveryFailed: async (
    orderId: number,
    payload: { fulfilmentGroupId?: number; isPerishable: boolean; callAttempts: number; doorWaitMinutes: number; reason: string }
  ): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/delivery-lifecycle/orders/${orderId}/failed`, payload);
    return res.data;
  },

  // ── Fresh Recurring Subscriptions ──────────────────────────────────
  getMyFreshSubscriptions: async (): Promise<any[]> => {
    const res = await apiClient.get<any[]>('/v1/fresh/subscriptions');
    return res.data;
  },

  createFreshSubscription: async (payload: {
    communityId?: number;
    deliveryDaysMask: number;
    deliverySlot: string;
    deliveryAddress: string;
    startDate?: string;
    endDate?: string;
    items: { vendorProductId: number; skuId?: string; quantity: number; unitOfMeasure?: string }[];
  }): Promise<any> => {
    const res = await apiClient.post<any>('/v1/fresh/subscriptions', payload);
    return res.data;
  },

  pauseFreshSubscription: async (subscriptionId: number, payload?: { pauseFrom?: string; pauseTo?: string; reason?: string }): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/subscriptions/${subscriptionId}/pause`, payload ?? {});
    return res.data;
  },

  resumeFreshSubscription: async (subscriptionId: number): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/subscriptions/${subscriptionId}/resume`, {});
    return res.data;
  },

  cancelFreshSubscription: async (subscriptionId: number): Promise<any> => {
    const res = await apiClient.post<any>(`/v1/fresh/subscriptions/${subscriptionId}/cancel`, {});
    return res.data;
  },
};
