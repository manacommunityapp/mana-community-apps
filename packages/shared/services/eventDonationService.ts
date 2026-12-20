import api from './apiClient';
import type { EventDonationResponse } from '@/types/events';

export const eventDonationService = {
  async getAll(eventId: number): Promise<EventDonationResponse[]> {
    const res = await api.get<EventDonationResponse[]>(`/events/${eventId}/donations`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async create(data: { eventId: number; donorName: string; flatNumber?: string; amount: number; anonymous?: boolean; note?: string; paymentMethod?: string }): Promise<EventDonationResponse> {
    const res = await api.post<EventDonationResponse>(`/events/${data.eventId}/donations`, data);
    if (!res.data?.id) {
      throw new Error('Failed to record donation.');
    }
    return res.data;
  },
};
