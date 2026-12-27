import api from './apiClient';

export interface OpenExploreListing {
  id: string;
  communityId: number | null;
  module: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  tags?: string[];
}

export interface OpenExploreResponse {
  results: OpenExploreListing[];
  total: number;
  facets?: Record<string, number>;
}

export type PersonalAddressType =
  | 'APARTMENT'
  | 'INDEPENDENT_HOUSE'
  | 'VILLA'
  | 'OFFICE'
  | 'HOSTEL'
  | 'SCHOOL_COLLEGE'
  | 'BUSINESS'
  | 'PICKUP';

export interface PersonalAddress {
  id: number;
  userId: number;
  label: string;
  addressType: PersonalAddressType;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  area?: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
}

export interface PersonalAddressInput {
  label?: string;
  addressType?: PersonalAddressType;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  area?: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

export const openPlatformService = {
  explorePublic: (params?: { q?: string; city?: string; area?: string; type?: string; page?: number; size?: number }) =>
    api.get<OpenExploreResponse>('/api/public/v1/explore', { params }).then((r) => r.data),

  exploreCategories: () =>
    api.get<Record<string, number>>('/api/public/v1/explore/categories').then((r) => r.data),

  getPublicListing: (id: string | number) =>
    api.get<OpenExploreListing>(`/api/public/v1/explore/listings/${id}`).then((r) => r.data),

  getMyProfile: () =>
    api.get<Record<string, unknown>>('/api/v1/me/profile').then((r) => r.data),

  getMyMemberships: () =>
    api.get<Record<string, unknown>>('/api/v1/me/memberships').then((r) => r.data),

  getMyActivity: () =>
    api.get<Record<string, unknown>>('/api/v1/me/activity').then((r) => r.data),

  listMyAddresses: () =>
    api.get<PersonalAddress[]>('/api/v1/me/addresses').then((r) => (Array.isArray(r.data) ? r.data : [])),

  createMyAddress: (input: PersonalAddressInput) =>
    api.post<PersonalAddress>('/api/v1/me/addresses', input).then((r) => r.data),

  setDefaultAddress: (addressId: number) =>
    api.put<PersonalAddress>(`/api/v1/me/addresses/${addressId}/default`, {}).then((r) => r.data),

  deleteMyAddress: (addressId: number) =>
    api.delete<void>(`/api/v1/me/addresses/${addressId}`).then(() => undefined),

  discoverOpenPlay: (params?: { sport?: string; skillLevel?: string }) =>
    api.get<Array<Record<string, unknown>>>('/api/sports-ops/open-play/discover', { params }).then((r) => (Array.isArray(r.data) ? r.data : [])),

  checkFreshLocation: (params: { postalCode?: string; lat?: number; lng?: number; communityId?: number }) =>
    api.get<Record<string, unknown>>('/api/v1/fresh/storefront/check-location', { params }).then((r) => r.data),

  listPublicSchools: (params?: { city?: string; q?: string }) =>
    api.get<Array<Record<string, unknown>>>('/api/education/public/institutions', { params }).then((r) => (Array.isArray(r.data) ? r.data : [])),
};
