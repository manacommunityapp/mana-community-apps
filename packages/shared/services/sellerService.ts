import api from './apiClient';

export type SellerType = 'HOME_CHEF' | 'TUTOR' | 'TAILOR' | 'BEAUTY' | 'PET_CARE' | 'OTHER';

export interface SellerProfile {
  id: number;
  businessName: string;
  sellerType: SellerType;
  description?: string;
  profilePhoto?: string;
  phone: string;
  avgRating: number;
  totalReviews: number;
  isVerified: boolean;
  isActive: boolean;
  communityId: number;
}

export interface SellerListing {
  id: number;
  sellerId: number;
  title: string;
  description?: string;
  category?: string;
  price?: number;
  priceUnit?: string;
  isAvailable: boolean;
}

export interface SellerReview {
  id: number;
  reviewerName: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export const sellerService = {
  async getCommunityListings(communityId: number, type?: SellerType): Promise<SellerProfile[]> {
    const params: Record<string, unknown> = { communityId };
    if (type) params.sellerType = type;
    const res = await api.get<SellerProfile[]>('/marketplace/sellers', { params });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getSellerProfile(sellerId: number): Promise<SellerProfile | null> {
    const res = await api.get<SellerProfile>(`/marketplace/sellers/${sellerId}`);
    return res.data ?? null;
  },

  async getSellerListings(sellerId: number): Promise<SellerListing[]> {
    const res = await api.get<SellerListing[]>(`/marketplace/sellers/${sellerId}/listings`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async getSellerReviews(sellerId: number): Promise<SellerReview[]> {
    const res = await api.get<SellerReview[]>(`/marketplace/sellers/${sellerId}/reviews`, {
      params: { size: 5 },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async submitReview(sellerId: number, rating: number, comment?: string): Promise<void> {
    await api.post(`/marketplace/sellers/${sellerId}/reviews`, { rating, comment });
  },
};
