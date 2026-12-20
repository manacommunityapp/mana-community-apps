import api from './apiClient';
import type { EventSponsorResponse } from '@/types/events';

export const eventSponsorService = {
  async getAll(eventId: number): Promise<EventSponsorResponse[]> {
    const res = await api.get<EventSponsorResponse[]>(`/events/${eventId}/sponsors`);
    return Array.isArray(res.data) ? res.data : [];
  },
};
