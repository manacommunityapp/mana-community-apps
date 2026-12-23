import api from './apiClient';
import { useAuth } from '@/hooks/useAuth';

export type BazaarStatus = 'UPCOMING' | 'OPEN' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type BazaarCategory = 'FLEA_MARKET' | 'FOOD_COURT' | 'CRAFT_FAIR' | 'MELA' | 'GARAGE_SALE' | 'OTHER';
export type StallSize = 'SMALL' | 'MEDIUM' | 'LARGE';
export type StallStatus = 'AVAILABLE' | 'BOOKED' | 'BLOCKED' | 'MY_BOOKING';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED';

export interface BazaarEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  imageUrl?: string;
  totalStalls: number;
  availableStalls: number;
  stallPrice: number;
  status: BazaarStatus;
  category: BazaarCategory;
  tags?: string[];
  organizerId: string;
}

export interface BazaarStall {
  id: string;
  bazaarId: string;
  stallNumber: string;
  row: number;
  column: number;
  size: StallSize;
  status: StallStatus;
  price: number;
  category?: string;
  bookedBy?: string;
}

export interface BazaarBooking {
  id: string;
  bazaarId: string;
  bazaarTitle: string;
  bazaarDate: string;
  stallId: string;
  stallNumber: string;
  size: StallSize;
  price: number;
  bookingDate: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  stallCategory?: string;
  notes?: string;
}

export interface CreateBookingRequest {
  bazaarId: string;
  stallId: string;
  stallCategory: string;
  notes?: string;
}

// Bazaars run on the server's market stalls (/market): events, stall layouts, and stall
// applications that the organiser approves before payment. Map them to the Bazaar screens' shapes.
const CATEGORIES: BazaarCategory[] = ['FLEA_MARKET', 'FOOD_COURT', 'CRAFT_FAIR', 'MELA', 'GARAGE_SALE', 'OTHER'];
const SIZES: StallSize[] = ['SMALL', 'MEDIUM', 'LARGE'];

const datePart = (iso?: string) => (iso ? String(iso).slice(0, 10) : '');
const timePart = (iso?: string) => (iso && String(iso).length > 15 ? String(iso).slice(11, 16) : '');

function eventStatus(raw: any): BazaarStatus {
  const now = Date.now();
  const start = raw?.startsAt ? new Date(raw.startsAt).getTime() : NaN;
  const end = raw?.endsAt ? new Date(raw.endsAt).getTime() : NaN;
  if (String(raw?.status).toUpperCase() === 'CANCELLED') return 'CANCELLED';
  if (!Number.isNaN(end) && now > end) return 'COMPLETED';
  if (!Number.isNaN(start) && now >= start) return 'ONGOING';
  return Number(raw?.availableStallCount ?? 0) > 0 ? 'OPEN' : 'UPCOMING';
}

export function toBazaarEvent(raw: any): BazaarEvent {
  const category = String(raw?.category ?? '').toUpperCase().replace(/\s+/g, '_') as BazaarCategory;
  return {
    id: String(raw?.id ?? ''),
    title: raw?.title ?? '',
    description: raw?.description ?? '',
    date: datePart(raw?.startsAt),
    startTime: timePart(raw?.startsAt),
    endTime: timePart(raw?.endsAt),
    venue: [raw?.venue, raw?.city].filter(Boolean).join(', '),
    imageUrl: raw?.bannerUrl ?? undefined,
    totalStalls: Number(raw?.availableStallCount ?? 0) + Number(raw?.vendorCount ?? 0),
    availableStalls: Number(raw?.availableStallCount ?? 0),
    stallPrice: 0,
    status: eventStatus(raw),
    category: CATEGORIES.includes(category) ? category : 'OTHER',
    organizerId: String(raw?.communityId ?? ''),
  };
}

export function toBazaarStall(raw: any): BazaarStall {
  const size = String(raw?.size ?? 'MEDIUM').toUpperCase() as StallSize;
  const st = String(raw?.status ?? '').toUpperCase();
  return {
    id: String(raw?.id ?? ''),
    bazaarId: String(raw?.eventId ?? ''),
    stallNumber: raw?.stallNumber ?? '',
    row: Number(raw?.floorRow ?? 0),
    column: Number(raw?.floorColumn ?? 0),
    size: SIZES.includes(size) ? size : 'MEDIUM',
    status: st === 'AVAILABLE' ? 'AVAILABLE' : st === 'BLOCKED' ? 'BLOCKED' : 'BOOKED',
    price: Number(raw?.price ?? 0),
    category: Array.isArray(raw?.allowedCategories) ? raw.allowedCategories[0] : undefined,
  };
}

export function toBazaarBooking(raw: any): BazaarBooking {
  const st = String(raw?.status ?? '').toUpperCase();
  return {
    id: String(raw?.id ?? ''),
    bazaarId: String(raw?.eventId ?? ''),
    bazaarTitle: raw?.eventTitle ?? '',
    bazaarDate: raw?.eventDate ?? '',
    stallId: String(raw?.stallId ?? ''),
    stallNumber: raw?.stallNumber ?? '',
    size: 'MEDIUM',
    price: Number(raw?.amountDue ?? 0),
    bookingDate: raw?.requestedAt ?? '',
    status: st === 'CONFIRMED' ? 'CONFIRMED'
      : ['REJECTED', 'EXPIRED', 'CANCELLED', 'WITHDRAWN', 'REFUND_PENDING'].includes(st) ? 'CANCELLED' : 'PENDING',
    paymentStatus: st === 'CONFIRMED' ? 'PAID' : st === 'REFUND_PENDING' ? 'REFUNDED' : 'PENDING',
    stallCategory: raw?.category ?? undefined,
    notes: raw?.rejectionReason ?? raw?.products ?? undefined,
  };
}

const list = (data: unknown) => (Array.isArray(data) ? data : []);

export const bazaarService = {
  async getEvents(status?: BazaarStatus): Promise<BazaarEvent[]> {
    try {
      const res = await api.get('/market/events');
      const events = list(res.data).map(toBazaarEvent);
      return status ? events.filter((e) => e.status === status) : events;
    } catch {
      return [];
    }
  },
  async getEventById(id: string): Promise<BazaarEvent | null> {
    const events = await bazaarService.getEvents();
    return events.find((e) => e.id === id) ?? null;
  },
  async getStallLayout(bazaarId: string): Promise<BazaarStall[]> {
    try {
      const res = await api.get(`/market/events/${bazaarId}/stalls`);
      return list(res.data).map(toBazaarStall);
    } catch {
      return [];
    }
  },
  /** Applies for the stall; the organiser approves it, then it can be paid for. */
  async bookStall(req: CreateBookingRequest): Promise<BazaarBooking> {
    const user: any = useAuth.getState().user ?? {};
    const name = user.fullName || user.name || 'Resident';
    try {
      const res = await api.post(`/market/events/${req.bazaarId}/applications`, {
        stallId: Number(req.stallId),
        vendorName: name,
        businessName: name,
        category: req.stallCategory || 'General',
        phone: user.phone || user.phoneNumber || '',
        products: req.notes?.trim() || req.stallCategory || 'General',
      });
      return toBazaarBooking(res.data);
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to book stall. Please try again.');
    }
  },
  async getMyBookings(): Promise<BazaarBooking[]> {
    try {
      const res = await api.get('/market/vendors/me/bookings');
      return list(res.data).map(toBazaarBooking);
    } catch {
      return [];
    }
  },
  /**
   * Withdraw an application or give up a stall. A paid stall is refunded in full up to 24 hours before
   * the bazaar; after that the server refuses and the organiser handles it.
   */
  async cancelBooking(bookingId: string, reason?: string): Promise<void> {
    try {
      await api.post(`/market/applications/${bookingId}/cancel`, { reason });
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'Could not cancel the booking. Please try again.');
    }
  },
};
