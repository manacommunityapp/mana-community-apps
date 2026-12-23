import api from './apiClient';
import type { EventSponsorResponse } from '@/types/events';

export interface StallCode {
  sponsorId: number;
  sponsorName: string;
  code: string;
  /** What the stall QR encodes. */
  qrValue: string;
}

export interface SponsorLead {
  id: number;
  name: string;
  /** Only present when the visitor chose to share it. */
  phone: string | null;
  sharedContact: boolean;
  createdAt: string;
}

export const eventSponsorService = {
  async getAll(eventId: number): Promise<EventSponsorResponse[]> {
    const res = await api.get<EventSponsorResponse[]>(`/events/${eventId}/sponsors`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Organisers: the QR code to put up at a sponsor's stall. */
  async stallCode(sponsorId: number): Promise<StallCode> {
    const res = await api.get<StallCode>(`/events/sponsors/${sponsorId}/stall-code`);
    return res.data;
  },

  /** Organisers: people who visited a sponsor's stall. */
  async leads(sponsorId: number): Promise<SponsorLead[]> {
    const res = await api.get<SponsorLead[]>(`/events/sponsors/${sponsorId}/leads`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Attendee: record a stall visit; the phone number goes to the sponsor only when shareContact is true. */
  async visitStall(code: string, shareContact: boolean): Promise<{ sponsorName: string; sharedContact: boolean }> {
    const res = await api.post<{ sponsorName: string; sharedContact: boolean }>('/events/sponsor-leads', { code, shareContact });
    return res.data;
  },
};
