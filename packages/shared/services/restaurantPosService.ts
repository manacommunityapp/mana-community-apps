import api from './apiClient';
import { computeRetailBill, formatKotText } from '@/utils/posCalculations';

export { formatKotText };

export interface PosRestaurant {
  id: number;
  name: string;
  description?: string;
  cuisineType?: string;
  address?: string;
  phone?: string;
  status?: string;
}

export interface PosMenuCategory {
  id: number;
  name: string;
}

export interface PosMenuItem {
  id: number;
  name: string;
  description?: string;
  price: number;
  isVeg?: boolean;
  isAvailable?: boolean;
  isCombo?: boolean;
}

export interface PosFoodOrder {
  id: number;
  orderNumber?: string;
  orderType?: string;
  tableNumber?: string;
  status: string;
  paymentMethod?: string;
  paymentStatus?: string;
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  deliveryOtp?: string;
  deliveryInstructions?: string;
  items?: Array<{ itemName: string; quantity: number; price: number }>;
}

export function previewRestaurantOrder(params: {
  lines: ReadonlyArray<{ qty: number; unitPrice: number }>;
  discountPercent?: number;
  gstPercent?: number;
}) {
  return computeRetailBill({
    lines: params.lines,
    discountPercent: params.discountPercent,
    taxRatePercent: params.gstPercent,
  });
}

export const restaurantPosService = {
  async getMyRestaurant(): Promise<PosRestaurant> {
    const res = await api.get<PosRestaurant>('/food/restaurants/mine');
    return res.data;
  },
  async createRestaurant(payload: Partial<PosRestaurant>): Promise<PosRestaurant> {
    const res = await api.post<PosRestaurant>('/food/restaurants', payload);
    return res.data;
  },
  async getCategories(restaurantId: number): Promise<PosMenuCategory[]> {
    const res = await api.get<PosMenuCategory[]>(`/food/restaurants/${restaurantId}/categories`);
    return Array.isArray(res.data) ? res.data : [];
  },
  async createCategory(restaurantId: number, name: string): Promise<PosMenuCategory> {
    const res = await api.post<PosMenuCategory>(`/food/restaurants/${restaurantId}/categories`, { name });
    return res.data;
  },
  async getMenu(restaurantId: number): Promise<PosMenuItem[]> {
    const res = await api.get<{ content?: PosMenuItem[] } | PosMenuItem[]>(`/food/restaurants/${restaurantId}/menu`, {
      params: { page: 0, size: 100 },
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : [];
  },
  async createMenuItem(restaurantId: number, payload: Partial<PosMenuItem>): Promise<PosMenuItem> {
    const res = await api.post<PosMenuItem>(`/food/restaurants/${restaurantId}/menu`, payload);
    return res.data;
  },
  async toggleAvailability(restaurantId: number, itemId: number, available: boolean): Promise<PosMenuItem> {
    const res = await api.patch<PosMenuItem>(
      `/food/restaurants/${restaurantId}/menu/items/${itemId}/availability`,
      null,
      { params: { available } },
    );
    return res.data;
  },
  async createOrder(payload: {
    restaurantId: number;
    orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
    tableNumber?: string;
    paymentMethod: string;
    paidNow: boolean;
    discountPercent?: number;
    gstPercent?: number;
    notes?: string;
    items: Array<{ itemId: number; quantity: number }>;
  }): Promise<PosFoodOrder> {
    const res = await api.post<PosFoodOrder>('/food/orders', payload);
    return res.data;
  },
  async getProviderOrders(restaurantId: number, status?: string): Promise<PosFoodOrder[]> {
    const res = await api.get<{ content?: PosFoodOrder[] } | PosFoodOrder[]>('/food/orders/provider', {
      params: { restaurantId, status, page: 0, size: 50 },
    });
    const d = res.data;
    return Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : [];
  },
  async getKdsOrders(restaurantId: number, status?: string): Promise<PosFoodOrder[]> {
    const res = await api.get<PosFoodOrder[]>('/food/kds/orders', { params: { restaurantId, status } });
    return Array.isArray(res.data) ? res.data : [];
  },
  async acceptKdsOrder(orderId: number, prepMinutes = 20): Promise<PosFoodOrder> {
    const res = await api.post<PosFoodOrder>(`/food/kds/orders/${orderId}/accept`, null, {
      params: { prepMinutes },
    });
    return res.data;
  },
  async markKdsReady(orderId: number): Promise<PosFoodOrder> {
    const res = await api.post<PosFoodOrder>(`/food/kds/orders/${orderId}/ready`);
    return res.data;
  },
  async rejectKdsOrder(orderId: number, reason: string): Promise<PosFoodOrder> {
    const res = await api.post<PosFoodOrder>(`/food/kds/orders/${orderId}/reject`, { reason });
    return res.data;
  },
  async updateStatus(orderId: number, status: string): Promise<PosFoodOrder> {
    const res = await api.patch<PosFoodOrder>(`/food/orders/${orderId}/status`, null, { params: { status } });
    return res.data;
  },
  async settleOrder(orderId: number, paymentMethod: 'CASH' | 'UPI' | 'CARD' | 'FLAT_TAB' | 'SPLIT'): Promise<PosFoodOrder> {
    const res = await api.post<PosFoodOrder>(`/food/orders/${orderId}/settle`, { paymentMethod });
    return res.data;
  },
};
