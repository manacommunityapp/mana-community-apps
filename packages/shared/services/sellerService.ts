import api from './apiClient';

export type SellerType = 'HOME_CHEF' | 'TUTOR' | 'TAILOR' | 'BEAUTY' | 'PET_CARE' | 'OTHER';

export interface SellerProfile {
  id: number;
  /** The seller's account; listings and reviews are filed under it. */
  userId?: number;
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

const rows = (data: any): any[] => (Array.isArray(data) ? data : Array.isArray(data?.content) ? data.content : []);

export const sellerService = {
  async getCommunityListings(communityId: number, type?: SellerType): Promise<SellerProfile[]> {
    const res = await api.get<any>(`/marketplace/sellers/community/${communityId}`, { params: { size: 100 } });
    const sellers = rows(res.data) as SellerProfile[];
    return type ? sellers.filter((s) => s.sellerType === type) : sellers;
  },

  async getSellerProfile(sellerId: number): Promise<SellerProfile | null> {
    const res = await api.get<SellerProfile>(`/marketplace/sellers/${sellerId}`);
    return res.data ?? null;
  },

  /** Listings by the seller's account (userId on the profile). */
  async getSellerListings(sellerUserId: number): Promise<SellerListing[]> {
    const res = await api.get<any>('/marketplace/listings', { params: { sellerId: sellerUserId, size: 50 } });
    return rows(res.data).map((l: any) => ({
      id: l.id,
      sellerId: sellerUserId,
      title: l.title,
      description: l.description,
      category: l.category,
      price: l.price == null ? undefined : Number(l.price),
      priceUnit: l.priceUnit,
      isAvailable: String(l.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE',
    }));
  },

  async getSellerReviews(sellerUserId: number): Promise<SellerReview[]> {
    const res = await api.get<any[]>(`/marketplace/reviews/seller/${sellerUserId}`);
    return rows(res.data).slice(0, 20);
  },

  /** Reviews belong to a listing; only buyers with a completed order for it can leave one. */
  async submitReview(listingId: number, rating: number, comment?: string): Promise<void> {
    try {
      await api.post('/marketplace/reviews', { listingId, rating, comment });
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'Could not submit the review.');
    }
  },
};
