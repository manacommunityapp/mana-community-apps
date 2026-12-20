import { apiClient } from './apiClient';
import type {
  WellnessPlan,
  WellnessSubscriber,
  WellnessSubscribeRequest,
  WellnessPauseRequest,
  WellnessMenuWeek,
  WellnessSwapRequest,
  WellnessSwap,
  WellnessCluster,
} from '@/types/wellnessBasket';

export const wellnessBasketService = {
  async getPlans(): Promise<WellnessPlan[]> {
    const res = await apiClient.get<WellnessPlan[]>('/wellness-basket/plans');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getSubscription(): Promise<WellnessSubscriber | null> {
    const res = await apiClient.get<WellnessSubscriber>('/wellness-basket/subscription');
    return res.status === 204 ? null : (res.data ?? null);
  },

  async subscribe(request: WellnessSubscribeRequest): Promise<WellnessSubscriber> {
    const res = await apiClient.post<WellnessSubscriber>('/wellness-basket/subscribe', request);
    return res.data;
  },

  async pauseSubscription(request: WellnessPauseRequest): Promise<WellnessSubscriber> {
    const res = await apiClient.post<WellnessSubscriber>('/wellness-basket/subscription/pause', request);
    return res.data;
  },

  async resumeSubscription(): Promise<WellnessSubscriber> {
    const res = await apiClient.post<WellnessSubscriber>('/wellness-basket/subscription/resume');
    return res.data;
  },

  async getMenuForWeek(weekStartDate?: string): Promise<WellnessMenuWeek | null> {
    const res = await apiClient.get<WellnessMenuWeek>('/wellness-basket/menu/week', {
      params: weekStartDate ? { weekStartDate } : {},
    });
    return res.status === 204 ? null : (res.data ?? null);
  },

  async requestSwap(request: WellnessSwapRequest): Promise<WellnessSwap> {
    const res = await apiClient.post<WellnessSwap>('/wellness-basket/menu/swap', request);
    return res.data;
  },

  async getClusters(): Promise<WellnessCluster[]> {
    const res = await apiClient.get<WellnessCluster[]>('/wellness-basket/clusters');
    return Array.isArray(res.data) ? res.data : [];
  },
};
