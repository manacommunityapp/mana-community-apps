import api from './apiClient';
import { mediaService } from './mediaService';
import { inferMimeType, verifyServerUploadResponse } from '@/security';
import type {
  MarketplaceListingDto, CreateListingRequest,
  MarketplaceFilters, PageResponse,
} from '@/types/api';

/**
 * Marketplace service.
 *
 * Backend base paths (mobile-friendly, isAuthenticated() only):
 *   Listings  → /api/marketplace/mobile/listings
 *   Wishlist  → /api/marketplace/wishlist
 *   Images    → /api/media/upload  (shared MediaController)
 *   Reports   → /api/marketplace/admin/moderation/report
 */
export const marketplaceService = {

  // ── Browse ───────────────────────────────────────────────────
  async getListings(
    filters: MarketplaceFilters = {},
    page = 0,
  ): Promise<PageResponse<MarketplaceListingDto>> {
    const res = await api.get<PageResponse<MarketplaceListingDto>>(
      '/marketplace/mobile/listings',
      { params: { ...filters, page, size: 20 } },
    );
    return (
      res.data ?? {
        content: [],
        page,
        size: 20,
        totalElements: 0,
        totalPages: 0,
      }
    );
  },

  async getListing(id: number): Promise<MarketplaceListingDto> {
    const res = await api.get<MarketplaceListingDto>(`/marketplace/mobile/listings/${id}`);
    if (!res.data) {
      throw new Error(`Marketplace listing ${id} not found.`);
    }
    return res.data;
  },

  // ── My Listings ──────────────────────────────────────────────
  async getMyListings(
    status?: 'ACTIVE' | 'SOLD' | 'EXPIRED',
    page = 0,
  ): Promise<PageResponse<MarketplaceListingDto>> {
    const res = await api.get<PageResponse<MarketplaceListingDto>>(
      '/marketplace/mobile/my-listings',
      { params: { ...(status ? { status } : {}), page, size: 20 } },
    );
    return (
      res.data ?? {
        content: [],
        page,
        size: 20,
        totalElements: 0,
        totalPages: 0,
      }
    );
  },

  // ── CRUD ─────────────────────────────────────────────────────
  async createListing(data: CreateListingRequest): Promise<MarketplaceListingDto> {
    const res = await api.post<MarketplaceListingDto>('/marketplace/mobile/listings', data);
    return res.data;
  },

  async updateListing(
    id: number,
    data: Partial<CreateListingRequest>,
  ): Promise<MarketplaceListingDto> {
    const res = await api.put<MarketplaceListingDto>(`/marketplace/mobile/listings/${id}`, data);
    return res.data;
  },

  async deleteListing(id: number): Promise<void> {
    await api.delete(`/marketplace/listings/${id}`);
  },

  /**
   * PUT /api/marketplace/mobile/listings/{id}/status
   * Backend supports: ACTIVE | SOLD | RESERVED | EXPIRED | UNDER_REVIEW
   */
  async markAsSold(id: number): Promise<void> {
    await api.put(`/marketplace/mobile/listings/${id}/status`, null, { params: { status: 'SOLD' } });
  },

  // ── Wishlist ─────────────────────────────────────────────────
  /**
   * GET /api/marketplace/wishlist
   * Returns paginated saved listings for the current user.
   */
  async getSavedListings(page = 0): Promise<PageResponse<MarketplaceListingDto>> {
    const res = await api.get<PageResponse<MarketplaceListingDto>>(
      '/marketplace/wishlist',
      { params: { page, size: 20 } },
    );
    return res.data;
  },

  /**
   * GET /api/marketplace/wishlist/check/{listingId}
   * Returns { isWishlisted: boolean } — used to set the heart icon state.
   */
  async isListingSaved(id: number): Promise<boolean> {
    const res = await api.get<{ isWishlisted: boolean }>(
      `/marketplace/wishlist/check/${id}`,
    );
    return res.data.isWishlisted;
  },

  /**
   * POST /api/marketplace/wishlist/toggle/{listingId}
   * Single idempotent toggle — adds if not saved, removes if already saved.
   * Replaces the separate save/unsave endpoints the mobile previously used.
   */
  async toggleSave(id: number): Promise<void> {
    await api.post(`/marketplace/wishlist/toggle/${id}`);
  },

  /**
   * Convenience aliases kept for backward-compat with screens that still
   * call saveListing() / unsaveListing() separately.
   * Both now route to the same toggle endpoint.
   */
  async saveListing(id: number): Promise<void> {
    return this.toggleSave(id);
  },

  async unsaveListing(id: number): Promise<void> {
    return this.toggleSave(id);
  },

  // ── Image upload ─────────────────────────────────────────────
  /**
   * POST /api/media/upload  (shared MediaController, multipart/form-data)
   * Returns { url: string } — pass the URL into CreateListingRequest.imageUrls[].
   *
   * Call this once per image BEFORE creating or updating the listing.
   */
  async uploadImage(
    localUri: string,
    declaredMimeType?: string,
    onProgress?: (pct: number) => void,
    communityId?: number,
  ): Promise<string> {
    const fileName = localUri.split('/').pop() ?? 'image.jpg';
    const mimeType = inferMimeType(localUri, declaredMimeType);

    try {
      const media = await mediaService.uploadMedia(
        { uri: localUri, name: fileName, type: mimeType },
        { module: 'MARKETPLACE', moduleId: 'listing', communityId: communityId ?? 0, mediaType: 'IMAGE' },

      );
      if (media?.url) return media.url;
    } catch (e) {
      console.warn('Presigned upload failed; falling back to direct multipart', e);
    }

    const form = new FormData();
    form.append('file', { uri: localUri, name: fileName, type: mimeType } as any);

    const res = await api.post<Record<string, unknown>>(
      '/media/upload',
      form,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
        },
      },
    );
    // Verifies server-side acceptance and extracts confirmed URL
    return verifyServerUploadResponse(res.data);
  },

  // ── Report ───────────────────────────────────────────────────
  /**
   * POST /api/marketplace/admin/moderation/report
   * Body: { listingId, reason }
   */
  async reportListing(id: number, reason: string): Promise<void> {
    await api.post('/marketplace/admin/moderation/report', { listingId: id, reason });
  },

  // ── Bargaining / Offers ──────────────────────────────────────
  async submitOffer(data: { listingId: number; offerPrice: number; note?: string }): Promise<any> {
    const res = await api.post(`/marketplace/offers/listing/${data.listingId}`, { offeredPrice: data.offerPrice, message: data.note });
    return res.data;
  },

  async getOffersForMyListings(): Promise<any[]> {
    const res = await api.get('/marketplace/offers/received');
    return res.data;
  },

  async getMySentOffers(): Promise<any[]> {
    const res = await api.get('/marketplace/offers/sent');
    return res.data;
  },

  async respondToOffer(offerId: number, status: 'ACCEPTED' | 'DECLINED', counterPrice?: number): Promise<any> {
    const res = await api.put(`/marketplace/offers/${offerId}/respond`, { status, counterPrice });
    return res.data;
  },

  // ── Orders & Gate Handover ───────────────────────────────────
  async getMyOrders(page = 0): Promise<PageResponse<any>> {
    const res = await api.get<PageResponse<any>>('/marketplace/orders/mine', {
      params: { page, size: 20 },
    });
    return res.data;
  },

  async getSellerOrders(page = 0): Promise<PageResponse<any>> {
    const res = await api.get<PageResponse<any>>('/marketplace/orders/selling', {
      params: { page, size: 20 },
    });
    return res.data;
  },

  async updateOrderStatus(orderId: number, status: string): Promise<any> {
    const res = await api.put(`/marketplace/orders/${orderId}/status?status=${status}`, {});
    return res.data;
  },

  async verifyPickupOtp(orderId: number, otp: string): Promise<any> {
    const res = await api.post(`/marketplace/orders/${orderId}/verify-otp?otp=${otp}`, {});
    return res.data;
  },

  /** The server decides whether the buyer may still cancel (status rules in MarketOrderStatusPolicy). */
  async cancelOrder(orderId: number): Promise<void> {
    await api.put(`/marketplace/orders/${orderId}/status`, {}, { params: { status: 'CANCELLED' } });
  },
};
