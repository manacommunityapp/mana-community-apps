import api from './apiClient';

// ── Types ────────────────────────────────────────────────────────

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';
export type EventType = 'COMMUNITY' | 'SOCIAL' | 'SPORTS' | 'CULTURAL' | 'RELIGIOUS' | 'MEETING' | 'WORKSHOP' | 'OTHER';

export interface EventAdminDashboardStats {
  totalEvents: number;
  upcomingEvents: number;
  liveEvents: number;
  totalRegistrations: number;
  totalVenues: number;
  publishedEvents: number;
}

export interface EventSummary {
  id: number;
  title: string;
  type: EventType | string;
  status: EventStatus | string;
  startDate: string;
  endDate?: string;
  venue?: string;
  registrationCount: number;
  maxAttendees?: number;
  organizer: string;
  priceType: string;
}

export interface EventRegistration {
  id: number;
  eventId: number;
  eventTitle: string;
  userName: string;
  userEmail?: string;
  flat?: string;
  registeredAt: string;
  status: string;
  ticketType?: string;
}

export interface EventVenue {
  id: number;
  name: string;
  type?: string;
  capacity?: number;
  location?: string;
  isAvailable: boolean;
  amenities?: string[];
}

export interface EventAnalyticsData {
  eventsByType: { type: string; count: number }[];
  registrationsByMonth: { month: string; count: number }[];
  topEvents: { name: string; registrations: number }[];
  venueUtilization: { venue: string; bookings: number }[];
  attendanceRate: number;
}

// ── Service ─────────────────────────────────────────────────────

export const eventAdminService = {
  /** Printable A4 sheet of attendee name badges with each pass's QR code. */
  async badgesPdf(eventId: number): Promise<ArrayBuffer> {
    const res = await api.get<ArrayBuffer>(`/events/${eventId}/badges/pdf`, { responseType: 'arraybuffer' });
    return res.data;
  },

  async getDashboardStats(): Promise<EventAdminDashboardStats> {
    const [eventsRes, venuesRes] = await Promise.all([
      api.get<any[]>('/events/all'),
      api.get<any[]>('/events/venues').catch(() => api.get<any[]>('/venues')).catch(() => null),
    ]);
    const events = Array.isArray(eventsRes.data) ? eventsRes.data : [];
    const now = new Date();
    return {
      totalEvents: events.length,
      upcomingEvents: events.filter(e => new Date(e.startDate || e.eventDate) > now && e.status !== 'CANCELLED').length,
      liveEvents: events.filter(e => {
        const start = new Date(e.startDate || e.eventDate);
        const end = e.endDate ? new Date(e.endDate) : new Date(start.getTime() + 3600000);
        return start <= now && end >= now && e.status !== 'CANCELLED';
      }).length,
      totalRegistrations: events.reduce((sum: number, e: any) => sum + (e.registrationCount ?? e.attendeesCount ?? 0), 0),
      totalVenues: venuesRes?.data?.length ?? 0,
      publishedEvents: events.filter(e => e.status === 'PUBLISHED').length,
    };
  },

  async getEvents(type?: string, status?: string): Promise<EventSummary[]> {
    const res = await api.get<any[]>('/events/all');
    let events = (Array.isArray(res.data) ? res.data : []).map(mapEventDto);
    if (type) events = events.filter(e => e.type === type);
    if (status) events = events.filter(e => e.status === status);
    return events;
  },

  async createEvent(data: {
    title: string; type: string; description?: string;
    startDate: string; endDate?: string; venue?: string;
    maxAttendees?: number; priceType?: string;
  }): Promise<EventSummary> {
    const res = await api.post<any>('/events', data);
    return mapEventDto(res.data);
  },

  async updateEvent(id: number, data: Partial<EventSummary>): Promise<void> {
    await api.put(`/events/${id}`, data);
  },

  async deleteEvent(id: number): Promise<void> {
    await api.delete(`/events/${id}`);
  },

  async getRegistrations(eventId?: number): Promise<EventRegistration[]> {
    const path = eventId ? `/events/${eventId}/registrations` : '/events/registrations';
    const res = await api.get<any[]>(path);
    const list = Array.isArray(res.data) ? res.data : [];
    return list.map(r => ({
      id: r.id,
      eventId: eventId ?? r.eventId ?? r.event?.id ?? 0,
      eventTitle: r.eventTitle || r.event?.title || '',
      userName: r.userName || r.user?.fullName || r.user?.name || '',
      userEmail: r.userEmail || r.user?.email,
      flat: r.flat || r.user?.flatNumber || '',
      registeredAt: r.registeredAt || r.createdAt || '',
      status: r.status || 'CONFIRMED',
      ticketType: r.ticketType,
    }));
  },

  async getVenues(): Promise<EventVenue[]> {
    const res = await api.get<any[]>('/events/venues').catch(() => api.get<any[]>('/venues'));
    return (Array.isArray(res.data) ? res.data : []).map(v => ({
      id: v.id,
      name: v.name || '',
      type: v.type || v.venueType || '',
      capacity: v.capacity,
      location: v.location || v.address || '',
      isAvailable: v.isAvailable ?? v.active ?? true,
      amenities: v.amenities,
    }));
  },

  async getAnalytics(): Promise<EventAnalyticsData> {
    const events = await eventAdminService.getEvents();
    const eventsByType: Record<string, number> = {};
    const venueCounts: Record<string, number> = {};
    const monthCounts: Record<string, number> = {};

    events.forEach(e => {
      const type = formatType(e.type);
      eventsByType[type] = (eventsByType[type] || 0) + 1;
      if (e.venue) venueCounts[e.venue] = (venueCounts[e.venue] || 0) + 1;
      if (e.startDate) {
        const d = new Date(e.startDate);
        if (!Number.isNaN(d.getTime())) {
          const month = d.toLocaleString('en-US', { month: 'short' });
          monthCounts[month] = (monthCounts[month] || 0) + e.registrationCount;
        }
      }
    });

    const totalRegs = events.reduce((s, e) => s + e.registrationCount, 0);
    const totalMax = events.filter(e => e.maxAttendees).reduce((s, e) => s + (e.maxAttendees || 0), 0);
    const attendanceRate = totalMax > 0 ? Math.round((totalRegs / totalMax) * 100) : 0;

    return {
      eventsByType: Object.entries(eventsByType).map(([type, count]) => ({ type, count })),
      registrationsByMonth: Object.entries(monthCounts).map(([month, count]) => ({ month, count })),
      topEvents: [...events]
        .sort((a, b) => b.registrationCount - a.registrationCount)
        .slice(0, 5)
        .map(e => ({ name: e.title, registrations: e.registrationCount })),
      venueUtilization: Object.entries(venueCounts).map(([venue, bookings]) => ({ venue, bookings })),
      attendanceRate,
    };
  },
};

function mapEventDto(e: any): EventSummary {
  return {
    id: e.id,
    title: e.title || e.name || '',
    type: e.type || e.eventType || 'OTHER',
    status: e.status || 'DRAFT',
    startDate: e.startDate || e.eventDate || '',
    endDate: e.endDate,
    venue: e.venue?.name || e.venueName || e.location || '',
    registrationCount: e.registrationCount ?? e.attendeesCount ?? 0,
    maxAttendees: e.maxAttendees ?? e.capacity,
    organizer: e.organizer || e.createdBy?.fullName || '',
    priceType: e.priceType || 'FREE',
  };
}

function formatType(type: string): string {
  return type.charAt(0) + type.slice(1).toLowerCase();
}
