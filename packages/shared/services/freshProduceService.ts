import { apiClient } from './apiClient';

export interface FreshProduct {
  id: number;
  communityId?: number;
  categoryId?: number;
  name: string;
  description?: string;
  unit?: string;
  price: number;
  stock: number;
  imageUrl?: string;
  active: boolean;
  category?: 'Vegetables' | 'Fruits' | 'Dairy & Eggs' | 'Leafy Greens' | 'Organic Staples';
}

export interface PlaceFreshOrderItem {
  productId: number;
  quantity: number;
}

export interface PlaceFreshOrderRequest {
  items: PlaceFreshOrderItem[];
  deliveryAddress?: string;
  deliverySlot?: string;
  notes?: string;
}

export interface FreshOrderItem {
  id?: number;
  productId: number;
  productName?: string;
  quantity: number;
  unitPrice: number;
}

export interface FreshOrder {
  id: number;
  communityId: number;
  residentId: number;
  status: 'PENDING' | 'CONFIRMED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  totalAmount: number;
  items: FreshOrderItem[];
  deliveryAddress?: string;
  deliverySlot?: string;
  notes?: string;
  createdAt?: string;
}

export const freshProduceService = {
  getProducts: async (communityId?: number): Promise<FreshProduct[]> => {
    const query = communityId ? `?communityId=${communityId}` : '';
    const res = await apiClient.get<any>(`/fresh/products${query}`);
    const data = res.data?.data ?? res.data;
    if (!Array.isArray(data)) {
      throw new Error('Unexpected response from fresh produce catalog.');
    }
    return data.map((item: any) => ({
      ...item,
      price: Number(item.price) || 0,
      category: item.category || 'Vegetables',
    }));
  },

  getProduct: async (id: number): Promise<FreshProduct | null> => {
    const res = await apiClient.get<any>(`/fresh/products/${id}`);
    return res.data?.data ?? res.data ?? null;
  },

  getMyOrders: async (): Promise<FreshOrder[]> => {
    const res = await apiClient.get<any>('/fresh/orders');
    const data = res.data?.data ?? res.data;
    if (!Array.isArray(data)) {
      throw new Error('Unexpected response while loading fresh orders.');
    }
    return data;
  },

  getOrder: async (id: number): Promise<FreshOrder | null> => {
    const res = await apiClient.get<any>(`/fresh/orders/${id}`);
    return res.data?.data ?? res.data ?? null;
  },

  placeOrder: async (data: PlaceFreshOrderRequest): Promise<FreshOrder> => {
    const res = await apiClient.post<any>('/fresh/orders', data);
    return res.data?.data || res.data;
  },

  cancelOrder: async (id: number): Promise<FreshOrder> => {
    const res = await apiClient.put<any>(`/fresh/orders/${id}/cancel`);
    return res.data?.data || res.data;
  },
};
