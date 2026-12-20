import api from './apiClient';
import type { EventExpenseResponse } from '@/types/events';

export const eventExpenseService = {
  async getAll(eventId: number): Promise<EventExpenseResponse[]> {
    const res = await api.get<EventExpenseResponse[]>(`/events/${eventId}/expenses`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async create(data: { eventId: number; description: string; amount: number; category: string; vendorName?: string }): Promise<EventExpenseResponse> {
    const res = await api.post<EventExpenseResponse>(`/events/${data.eventId}/expenses`, data);
    if (!res.data?.id) {
      throw new Error('Failed to record expense.');
    }
    return res.data;
  },
};
