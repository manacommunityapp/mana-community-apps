import { apiClient } from './apiClient';
import type {
  FreshFoodProduct,
  FreshFoodProductCategory,
  BreakfastCombo,
  DailyBasket,
  DailyBasketItem,
  CreateDailyBasketItemRequest,
  UpdateDailyBasketItemRequest,
  VacationPauseRequest,
  DeliveryPassDto,
  HandoverVerifyRequest,
  DayOfWeek,
} from '@/types/freshKitchen';

const EMPTY_BASKET: DailyBasket = {
  id: '',
  userId: '',
  communityId: 0,
  flatNumber: '',
  deliveryAddress: '',
  executionMode: 'AUTO_ORDER',
  isVacationPaused: false,
  items: [],
  preferredDeliveryTime: '',
  totalDailyEstimate: 0,
  totalWeeklyEstimate: 0,
  monthlyProjection: 0,
  status: 'ACTIVE',
  createdAt: '',
  updatedAt: '',
};

export const freshKitchenService = {
  getProducts: async (category?: FreshFoodProductCategory): Promise<FreshFoodProduct[]> => {
    const endpoint = category && category !== 'ALL'
      ? `/fresh-kitchen/products?category=${category}`
      : '/fresh-kitchen/products';
    const response = await apiClient.get(endpoint);
    const data = (response.data as any)?.data || response.data;
    if (!Array.isArray(data)) return [];
    return data.map((item: any) => ({
      ...item,
      id: String(item.productId || item.id),
      price: Number(item.unitPrice || item.price || 0),
      mrp: Math.round(Number(item.unitPrice || item.price || 0) * 1.2),
      inStock: !item.isSoldOut,
      shelfLifeHours: item.shelfLifeHours || 48,
      storageTempMin: item.storageTempMin || 2,
      storageTempMax: item.storageTempMax || 4,
    }));
  },

  getProductById: async (id: string): Promise<FreshFoodProduct> => {
    const response = await apiClient.get(`/fresh-kitchen/products/${id}`);
    return (response.data as any)?.data || response.data;
  },

  getBreakfastCombos: async (): Promise<BreakfastCombo[]> => {
    const response = await apiClient.get('/fresh-kitchen/combos');
    const data = (response.data as any)?.data || response.data;
    return Array.isArray(data) ? data : [];
  },

  getDailyBasket: async (): Promise<DailyBasket> => {
    const response = await apiClient.get('/daily-basket');
    const data = (response.data as any)?.data || response.data;
    return data && (data.id || data.items) ? normalizeDailyBasket(data) : { ...EMPTY_BASKET };
  },

  addItemToDailyBasket: async (request: CreateDailyBasketItemRequest): Promise<DailyBasketItem> => {
    const payload = {
      productId: request.productId || request.comboId || 'prod-custom',
      productName: request.itemName,
      itemName: request.itemName,
      category: request.itemCategory,
      unitPrice: request.unitPrice,
      quantity: request.quantity || 1,
      scheduledDays: request.scheduledDays,
      mon: request.scheduledDays ? request.scheduledDays.includes('MON') : true,
      tue: request.scheduledDays ? request.scheduledDays.includes('TUE') : true,
      wed: request.scheduledDays ? request.scheduledDays.includes('WED') : true,
      thu: request.scheduledDays ? request.scheduledDays.includes('THU') : true,
      fri: request.scheduledDays ? request.scheduledDays.includes('FRI') : true,
      sat: request.scheduledDays ? request.scheduledDays.includes('SAT') : false,
      sun: request.scheduledDays ? request.scheduledDays.includes('SUN') : false,
      specialInstructions: request.specialInstructions,
    };
    const response = await apiClient.post('/daily-basket/items', payload);
    const data = (response.data as any)?.data || response.data;
    return normalizeBasketItem(data);
  },

  updateDailyBasketItem: async (itemId: string, request: UpdateDailyBasketItemRequest): Promise<DailyBasketItem> => {
    const payload = {
      quantity: request.quantity,
      scheduledDays: request.scheduledDays,
      mon: request.scheduledDays ? request.scheduledDays.includes('MON') : undefined,
      tue: request.scheduledDays ? request.scheduledDays.includes('TUE') : undefined,
      wed: request.scheduledDays ? request.scheduledDays.includes('WED') : undefined,
      thu: request.scheduledDays ? request.scheduledDays.includes('THU') : undefined,
      fri: request.scheduledDays ? request.scheduledDays.includes('FRI') : undefined,
      sat: request.scheduledDays ? request.scheduledDays.includes('SAT') : undefined,
      sun: request.scheduledDays ? request.scheduledDays.includes('SUN') : undefined,
      isPaused: request.isPaused,
      specialInstructions: request.specialInstructions,
    };
    const response = await apiClient.put(`/daily-basket/items/${itemId}`, payload);
    const data = (response.data as any)?.data || response.data;
    return normalizeBasketItem(data);
  },

  deleteDailyBasketItem: async (itemId: string): Promise<void> => {
    await apiClient.delete(`/daily-basket/items/${itemId}`);
  },

  pauseDailyBasket: async (request: VacationPauseRequest): Promise<DailyBasket> => {
    const response = await apiClient.post('/daily-basket/pause', {
      pauseStartDate: request.vacationStartDate,
      pauseEndDate: request.vacationEndDate,
    });
    const data = (response.data as any)?.data || response.data;
    return normalizeDailyBasket(data);
  },

  resumeDailyBasket: async (): Promise<DailyBasket> => {
    const response = await apiClient.post('/daily-basket/resume', {});
    const data = (response.data as any)?.data || response.data;
    return normalizeDailyBasket(data);
  },

  getTodayDeliveryPass: async (): Promise<DeliveryPassDto | null> => {
    try {
      const response = await apiClient.get('/daily-basket/today-pass');
      const payload = (response.data as any)?.data || response.data;
      return payload || null;
    } catch {
      return null;
    }
  },

  lookupDeliveryOrder: async (tokenOrNumber: string): Promise<DeliveryPassDto> => {
    const response = await apiClient.get('/daily-basket/orders/lookup', {
      params: {
        query: tokenOrNumber,
        tokenOrNumber,
      },
    });
    return (response.data as any)?.data || response.data;
  },

  verifyDeliveryHandover: async (request: HandoverVerifyRequest): Promise<DeliveryPassDto> => {
    const response = await apiClient.post('/daily-basket/handover/verify', request);
    return (response.data as any)?.data || response.data;
  },
};

function normalizeBasketItem(raw: any): DailyBasketItem {
  if (!raw) {
    return {
      id: '',
      productId: '',
      itemName: 'Item',
      itemCategory: 'BATTER',
      unitPrice: 0,
      quantity: 1,
      scheduledDays: ['MON', 'WED', 'FRI'],
      isPaused: false,
    };
  }

  const days: DayOfWeek[] = [];
  if (Array.isArray(raw.scheduledDays) && raw.scheduledDays.length > 0) {
    days.push(...raw.scheduledDays);
  } else {
    if (raw.mon) days.push('MON');
    if (raw.tue) days.push('TUE');
    if (raw.wed) days.push('WED');
    if (raw.thu) days.push('THU');
    if (raw.fri) days.push('FRI');
    if (raw.sat) days.push('SAT');
    if (raw.sun) days.push('SUN');
  }

  return {
    id: String(raw.id || ''),
    basketId: raw.basketId ? String(raw.basketId) : undefined,
    productId: String(raw.productId || ''),
    itemName: raw.itemName || raw.productName || 'Fresh Item',
    itemCategory: raw.itemCategory || raw.category || 'STANDARD_BATTER',
    unitPrice: Number(raw.unitPrice || 0),
    quantity: Number(raw.quantity || 1),
    scheduledDays: days.length > 0 ? days : ['MON', 'WED', 'FRI'],
    isPaused: raw.isPaused !== undefined ? Boolean(raw.isPaused) : (raw.isActive !== undefined ? !raw.isActive : false),
    specialInstructions: raw.specialInstructions,
  };
}

function normalizeDailyBasket(raw: any): DailyBasket {
  if (!raw) return { ...EMPTY_BASKET };
  const rawItems = raw.items || [];
  const items = Array.isArray(rawItems) ? rawItems.map(normalizeBasketItem) : [];
  return {
    ...raw,
    id: String(raw.id || ''),
    items,
    isVacationPaused: Boolean(raw.isVacationPaused || raw.vacationPaused),
  };
}

export async function skipNextDailyBasketDelivery(date?: string): Promise<DailyBasket> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  const res = await apiClient.post<any>(`/api/v1/daily-basket/skip-next${qs}`, {});
  return normalizeDailyBasket(res.data);
}
