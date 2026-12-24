import apiClient from './apiClient';

export interface ResidentDeliveryPreference {
  id?: number;
  userId?: number;
  communityId: number;
  flatNumber: string;
  autoApproveSwiggy: boolean;
  autoApproveZomato: boolean;
  autoApproveBlinkit: boolean;
  autoApproveZepto: boolean;
  autoApproveAmazon: boolean;
  autoApproveOther: boolean;
  defaultLeaveAtGate: boolean;
  deliveryInstructions?: string;
}

export interface ExpressVerifyResponse {
  allowed: boolean;
  message: string;
  orderId?: string;
  partner?: string;
  riderName?: string;
  flatNumber?: string;
  barrierAction: 'OPEN_BOOM_BARRIER' | 'HOLD';
  timestamp: string;
}

export interface ExpressBatchManifestResponse {
  success: boolean;
  allowed: boolean;
  manifestCode: string;
  partner?: string;
  status?: string;
  totalPackages?: number;
  distinctFlats?: number;
  distinctFlatsNotified?: number;
  deliveredPackages?: number;
  pendingPackages?: number;
  barrierAction: 'OPEN_BOOM_BARRIER' | 'OPEN_EXIT_BARRIER' | 'HOLD';
  message: string;
}

export interface ExpressBatchCheckoutRequest {
  manifestCode: string;
  gateId?: string;
  deliveredOrderIds?: string[];
  undeliveredOrderIds?: string[];
}

export const expressDeliveryService = {
  async getPreferences(communityId: number, flatNumber: string): Promise<ResidentDeliveryPreference> {
    try {
      const res = await apiClient.get<ResidentDeliveryPreference>(
        `/api/v1/partners/delivery/preferences/${communityId}/${encodeURIComponent(flatNumber)}`
      );
      return res.data;
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'Could not load your delivery preferences.');
    }
  },

  async updatePreferences(pref: ResidentDeliveryPreference): Promise<ResidentDeliveryPreference> {
    try {
      const res = await apiClient.put<ResidentDeliveryPreference>(
        '/api/v1/partners/delivery/preferences',
        pref
      );
      return res.data;
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'Your delivery preferences were not saved.');
    }
  },

  async verifyEntry(entryCode: string, gateId = 'GATE_1'): Promise<ExpressVerifyResponse> {
    try {
      const res = await apiClient.post<ExpressVerifyResponse>('/api/v1/partners/delivery/verify', {
        entryCode,
        gateId,
      });
      return res.data;
    } catch (e: any) {
      // Never approve at the gate without the server: the guard must check by hand.
      return {
        allowed: false,
        message: e?.response?.data?.message || 'Could not check this code. Check with the resident before letting them in.',
        barrierAction: 'HOLD',
        timestamp: new Date().toISOString(),
      };
    }
  },

  isBatchManifestCode(entryCode: string): boolean {
    return entryCode.trim().toUpperCase().startsWith('EXP-B-');
  },

  async verifyBatchManifest(entryCode: string, gateId = 'GATE_1'): Promise<ExpressBatchManifestResponse> {
    try {
      const res = await apiClient.post<ExpressBatchManifestResponse>('/api/v1/partners/delivery/batch/verify', {
        entryCode,
        gateId,
      });
      return res.data;
    } catch (e: any) {
      return {
        success: false,
        allowed: false,
        manifestCode: entryCode.trim().toUpperCase(),
        status: 'DENIED',
        barrierAction: 'HOLD',
        message: e?.response?.data?.message || 'Could not check this batch. Check each parcel by hand.',
      };
    }
  },

  async reconcileBatchExit(req: ExpressBatchCheckoutRequest): Promise<ExpressBatchManifestResponse> {
    try {
      const res = await apiClient.post<ExpressBatchManifestResponse>('/api/v1/partners/delivery/batch/checkout', req);
      return res.data;
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'The exit was not recorded. Try again.');
    }
  },
};
