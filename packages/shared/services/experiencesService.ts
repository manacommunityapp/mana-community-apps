import api from './apiClient';

// ── Types ────────────────────────────────────────────────────────────────────

export type ExperienceCategory =
  | 'MOVIES' | 'LIVE_EVENTS' | 'SPORTS' | 'KIDS_FAMILY'
  | 'WORKSHOPS' | 'OUTINGS' | 'ONLINE';

export type ExperienceVisibility = 'OPEN' | 'MEMBERS_ONLY' | 'INVITE_ONLY';
export type ExperienceStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type BookingStatus = 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'ATTENDED';

export interface Experience {
  id: string;
  title: string;
  category: ExperienceCategory;
  emoji: string;
  backdrop_color: string;
  description: string;
  organizer_name: string;
  organizer_verified: boolean;
  venue: string;
  venue_area: string;
  start_date: string;
  end_date?: string;
  start_time: string;
  duration_mins?: number;
  is_free: boolean;
  price_individual?: number;
  price_group?: number;
  group_min_size?: number;
  group_current_size?: number;
  group_deadline?: string;
  visibility: ExperienceVisibility;
  community_tag?: string;
  capacity: number;
  registered_count: number;
  status: ExperienceStatus;
  is_featured: boolean;
  tags: string[];
  age_suitability?: string;
  refund_policy?: string;
  image_url?: string;
}

export interface FamilyMember {
  name: string;
  age?: number;
}

export interface ExperienceBooking {
  booking_id: string;
  experience_id: string;
  experience_title: string;
  category: ExperienceCategory;
  emoji: string;
  backdrop_color: string;
  ticket_type: 'GENERAL' | 'FAMILY' | 'GROUP' | 'VIP';
  attendee_count: number;
  total_amount: number;
  original_amount?: number;
  discount_amount?: number;
  coupon_code?: string;
  status: BookingStatus;
  refund_status?: 'NONE' | 'REQUESTED' | 'APPROVED' | 'PROCESSED';
  booked_at: string;
  qr_data: string;
  qr_pass_code: string;
  venue: string;
  start_date: string;
  start_time: string;
  payment_ref?: string;
  upi_intent_url?: string;
  family_members?: FamilyMember[];
}

export interface BookingRequest {
  experience_id: string;
  ticket_type: 'GENERAL' | 'FAMILY' | 'GROUP' | 'VIP';
  attendee_count: number;
  attendee_name: string;
  attendee_phone: string;
  is_group_booking: boolean;
  coupon_code?: string;
  family_members?: FamilyMember[];
}

// ── P2 Types ─────────────────────────────────────────────────────────────────

export interface CouponResult {
  valid: boolean;
  code: string;
  discount_type: 'PERCENT' | 'FLAT';
  discount_value: number;
  discount_amount: number;
  final_amount: number;
  message: string;
}

export interface WaitlistEntry {
  waitlist_id: string;
  experience_id: string;
  position: number;
  name: string;
  phone: string;
  joined_at: string;
}

export interface OrganizerAttendee {
  booking_id: string;
  name: string;
  phone: string;
  ticket_type: string;
  attendee_count: number;
  amount_paid: number;
  status: BookingStatus;
  booked_at: string;
  checked_in: boolean;
  checked_in_at?: string;
  coupon_used?: string;
  refund_status?: 'NONE' | 'REQUESTED' | 'APPROVED' | 'PROCESSED';
}

export interface OrganizerReport {
  experience_id: string;
  experience_title: string;
  emoji: string;
  backdrop_color: string;
  start_date: string;
  venue: string;
  capacity: number;
  registered_count: number;
  checked_in_count: number;
  gross_revenue: number;
  platform_fee: number;
  net_settlement: number;
  refunds_total: number;
  ticket_breakdown: { type: string; count: number; revenue: number }[];
  coupon_usage_count: number;
  attendees: OrganizerAttendee[];
}

export interface RefundRequest {
  refund_id: string;
  booking_id: string;
  reason: string;
  amount_requested: number;
  status: 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';
  requested_at: string;
  estimated_days: number;
}

// ── P3 Types ─────────────────────────────────────────────────────────────────

export type PartnerCategory =
  | 'RESTAURANT' | 'SPORTS_VENUE' | 'ACTIVITY_CENTER'
  | 'COACHING' | 'ENTERTAINMENT' | 'WELLNESS' | 'RETAIL';

export interface Partner {
  id: string;
  name: string;
  category: PartnerCategory;
  emoji: string;
  backdrop_color: string;
  tagline: string;
  description: string;
  address: string;
  area: string;
  rating: number;
  review_count: number;
  is_verified: boolean;
  is_featured: boolean;
  discount_for_members?: string;
  contact_phone?: string;
  website_url?: string;
  booking_url?: string;
  amenities: string[];
  photos_count: number;
  open_hours?: string;
  price_range: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
  experience_ids?: string[];
}

export interface ExperienceReview {
  review_id: string;
  experience_id: string;
  reviewer_name: string;
  reviewer_initials: string;
  rating: number;
  title: string;
  body: string;
  attended_date: string;
  created_at: string;
  helpful_count: number;
  verified_attendee: boolean;
  photos_count: number;
}

export interface ReviewRequest {
  experience_id: string;
  booking_id: string;
  rating: number;
  title: string;
  body: string;
  reviewer_name?: string;
}

export interface CoachingSession {
  session_id: string;
  partner_id: string;
  partner_name: string;
  sport: string;
  emoji: string;
  coach_name: string;
  coach_bio: string;
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'ALL';
  duration_mins: number;
  price_per_session: number;
  group_size_max: number;
  available_slots: { date: string; time: string; spots_left: number }[];
  venue: string;
  area: string;
}

// ── Mock Data ────────────────────────────────────────────────────────────────

function nextDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split('T')[0];
}

// ── P3 Mock Data ─────────────────────────────────────────────────────────────

export const PARTNER_CATEGORY_META: Record<PartnerCategory, { label: string; emoji: string; color: string; bg: string }> = {
  RESTAURANT:       { label: 'Restaurant',      emoji: '🍽️', color: '#B45309', bg: '#FEF3C7' },
  SPORTS_VENUE:     { label: 'Sports Venue',    emoji: '🏟️', color: '#047857', bg: '#D1FAE5' },
  ACTIVITY_CENTER:  { label: 'Activity Center', emoji: '🎯', color: '#7C3AED', bg: '#EDE9FE' },
  COACHING:         { label: 'Coaching',        emoji: '🏅', color: '#0891B2', bg: '#ECFEFF' },
  ENTERTAINMENT:    { label: 'Entertainment',   emoji: '🎪', color: '#DB2777', bg: '#FCE7F3' },
  WELLNESS:         { label: 'Wellness',        emoji: '🧘', color: '#059669', bg: '#ECFDF5' },
  RETAIL:           { label: 'Retail',          emoji: '🛍️', color: '#2563EB', bg: '#DBEAFE' },
};

// ── Service ──────────────────────────────────────────────────────────────────

function normalizeExperience(raw: any): Experience {
  return {
    id: String(raw.id),
    title: raw.title || '',
    category: (raw.category || 'WORKSHOPS') as ExperienceCategory,
    emoji: raw.emoji || '✨',
    backdrop_color: raw.backdrop_color || raw.backdropColor || '#4F46E5',
    description: raw.description || '',
    organizer_name: raw.organizer_name || raw.organizerName || 'Organizer',
    organizer_verified: Boolean(raw.organizer_verified ?? raw.organizerVerified),
    venue: raw.venue || '',
    venue_area: raw.venue_area || raw.venueArea || '',
    start_date: raw.start_date || raw.startDate || '',
    end_date: raw.end_date || raw.endDate,
    start_time: raw.start_time || raw.startTime || '',
    duration_mins: raw.duration_mins ?? raw.durationMins,
    is_free: Boolean(raw.is_free ?? raw.isFree),
    price_individual: raw.price_individual ?? raw.priceIndividual,
    price_group: raw.price_group ?? raw.priceGroup,
    group_min_size: raw.group_min_size ?? raw.groupMinSize,
    group_current_size: raw.group_current_size ?? raw.groupCurrentSize,
    group_deadline: raw.group_deadline || raw.groupDeadline,
    visibility: (raw.visibility || 'OPEN') as ExperienceVisibility,
    community_tag: raw.community_tag || raw.communityTag,
    capacity: raw.capacity ?? 50,
    registered_count: raw.registered_count ?? raw.registeredCount ?? 0,
    status: (raw.status || 'UPCOMING') as ExperienceStatus,
    is_featured: Boolean(raw.is_featured ?? raw.isFeatured),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    age_suitability: raw.age_suitability || raw.ageSuitability,
    refund_policy: raw.refund_policy || raw.refundPolicy,
    image_url: raw.image_url || raw.imageUrl,
  };
}

export const experiencesService = {
  async getExperiences(params?: {
    category?: ExperienceCategory;
    query?: string;
    community?: string;
    featured?: boolean;
  }): Promise<Experience[]> {
    const { data } = await api.get<any[]>('/v1/experiences', {
      params: {
        category: params?.category,
        query: params?.query,
        community: params?.community,
        featured: params?.featured ? true : undefined,
      },
    });
    return Array.isArray(data) ? data.map(normalizeExperience) : [];
  },

  async createExperience(payload: {
    title: string;
    category: ExperienceCategory;
    emoji?: string;
    backdropColor?: string;
    description: string;
    venue: string;
    venueArea: string;
    startDate: string;
    startTime: string;
    durationMins?: number;
    isFree: boolean;
    priceIndividual?: number;
    priceGroup?: number;
    groupMinSize?: number;
    visibility?: ExperienceVisibility;
    capacity: number;
    ageSuitability?: string;
  }): Promise<Experience> {
    const { data } = await api.post<any>('/v1/experiences', payload);
    return normalizeExperience(data);
  },

  async getExperience(id: string): Promise<Experience | null> {
    const { data } = await api.get<{ experience?: any } | any>(`/v1/experiences/${encodeURIComponent(id)}`);
    if (!data) return null;
    if ('experience' in data && data.experience) return normalizeExperience(data.experience);
    return normalizeExperience(data);
  },

  async getMyBookings(): Promise<ExperienceBooking[]> {
    const { data } = await api.get<any[]>('/v1/experiences/my-bookings');
    if (!Array.isArray(data)) return [];
    return data.map((b: any) => ({
      booking_id: b.booking_id || b.bookingId,
      experience_id: b.experience_id || b.experienceId,
      experience_title: b.experience_title || b.experienceTitle,
      category: b.category,
      emoji: b.emoji,
      backdrop_color: b.backdrop_color || b.backdropColor,
      ticket_type: b.ticket_type || b.ticketType,
      attendee_count: b.attendee_count ?? b.attendeeCount ?? 1,
      total_amount: b.total_amount ?? b.totalAmount ?? 0,
      original_amount: b.original_amount ?? b.originalAmount,
      discount_amount: b.discount_amount ?? b.discountAmount,
      coupon_code: b.coupon_code || b.couponCode,
      status: b.status,
      booked_at: b.booked_at || b.bookedAt,
      qr_data: b.qr_data || b.qrData,
      qr_pass_code: b.qr_pass_code || b.qrPassCode || b.bookingId || b.booking_id,
      venue: b.venue,
      start_date: b.start_date || b.startDate,
      start_time: b.start_time || b.startTime,
      refund_status: b.refund_status || b.refundStatus,
      family_members: b.family_members || b.familyMembers,
    }));
  },

  async bookExperience(req: BookingRequest): Promise<ExperienceBooking> {
    const { data } = await api.post<any>('/v1/experiences/book', {
      experienceId: req.experience_id,
      attendeeCount: req.attendee_count,
      ticketType: req.ticket_type,
      couponCode: req.coupon_code,
      familyMembers: req.family_members,
    });
    if (!data?.booking_id && !data?.bookingId) {
      throw new Error('Booking was not confirmed by the server.');
    }
    return {
      booking_id: data.booking_id || data.bookingId,
      experience_id: req.experience_id,
      experience_title: data.experience_title || data.experienceTitle || '',
      category: data.category || 'WORKSHOPS',
      emoji: data.emoji || '✨',
      backdrop_color: data.backdrop_color || data.backdropColor || '#059669',
      ticket_type: req.ticket_type,
      attendee_count: req.attendee_count,
      total_amount: data.total_amount ?? data.totalAmount ?? 0,
      status: (data.status || 'CONFIRMED') as BookingStatus,
      booked_at: data.booked_at || data.bookedAt || new Date().toISOString(),
      qr_data: data.qr_data || data.qrData || `${data.bookingId || data.booking_id}|${req.experience_id}`,
      qr_pass_code: data.bookingId || data.booking_id,
      venue: data.venue,
      start_date: data.startDate || data.start_date,
      start_time: data.startTime || data.start_time,
      payment_ref: data.payment_ref,
      upi_intent_url: data.upi_intent_url || data.upiIntentUrl,
    };
  },

  async cancelBooking(bookingId: string): Promise<void> {
    await api.post(`/v1/experiences/bookings/${encodeURIComponent(bookingId)}/cancel`);
  },

  // ── P2 Methods ──────────────────────────────────────────────────────────────

  async validateCoupon(code: string, experienceId: string, originalAmount: number): Promise<CouponResult> {
    const { data } = await api.post<any>('/v1/experiences/coupons/validate', {
      code,
      experienceId,
      originalAmount,
    });
    if (!data || typeof data.valid !== 'boolean') throw new Error('The coupon could not be checked.');
    return {
      valid: data.valid,
      code: data.code || code.toUpperCase(),
      discount_type: (data.discountType || data.discount_type || 'PERCENT') as 'PERCENT' | 'FLAT',
      discount_value: data.discountValue ?? data.discount_value ?? 0,
      discount_amount: data.discountAmount ?? data.discount_amount ?? 0,
      final_amount: data.finalAmount ?? data.final_amount ?? originalAmount,
      message: data.message || 'Coupon applied',
    };
  },

  async joinWaitlist(experienceId: string, name: string, phone: string): Promise<WaitlistEntry> {
    const { data } = await api.post<any>('/v1/experiences/waitlist', {
      experienceId,
      name,
      phone,
    });
    return {
      waitlist_id: data.waitlist_id || data.waitlistId,
      experience_id: experienceId,
      position: data.position || 1,
      name,
      phone,
      joined_at: data.joinedAt || data.joined_at || new Date().toISOString(),
    };
  },

  async requestRefund(bookingId: string, reason: string, amount: number): Promise<RefundRequest> {
    const { data } = await api.post<any>('/v1/experiences/refund', {
      bookingId,
      reason,
      amount,
    });
    return {
      refund_id: data.refund_id || data.refundId,
      booking_id: bookingId,
      reason,
      amount_requested: data.amountRequested ?? data.amount_requested ?? amount,
      status: (data.status || 'REQUESTED') as 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSED',
      requested_at: data.requestedAt || data.requested_at || new Date().toISOString(),
      estimated_days: data.estimatedDays ?? data.estimated_days ?? 5,
    };
  },

  async getMyOrganizedExperiences(): Promise<Experience[]> {
    const { data } = await api.get<any[]>('/v1/experiences/organizer');
    return Array.isArray(data) ? data.map(normalizeExperience) : [];
  },

  async getOrganizerReport(experienceId: string): Promise<OrganizerReport> {
    const { data } = await api.get<any>(`/v1/experiences/organizer/${encodeURIComponent(experienceId)}/report`);
    return {
      experience_id: data.experienceId || data.experience_id,
      experience_title: data.experienceTitle || data.experience_title,
      emoji: data.emoji,
      backdrop_color: data.backdropColor || data.backdrop_color,
      start_date: data.startDate || data.start_date,
      venue: data.venue,
      capacity: data.capacity ?? 0,
      registered_count: data.registeredCount ?? data.registered_count ?? 0,
      checked_in_count: data.checkedInCount ?? data.checked_in_count ?? 0,
      gross_revenue: data.grossRevenue ?? data.gross_revenue ?? 0,
      platform_fee: data.platformFee ?? data.platform_fee ?? 0,
      net_settlement: data.netSettlement ?? data.net_settlement ?? 0,
      refunds_total: data.refundsTotal ?? data.refund_total ?? data.refunds_total ?? 0,
      ticket_breakdown: data.ticketBreakdown || data.ticket_breakdown || [],
      coupon_usage_count: data.couponUsageCount ?? data.coupon_usage_count ?? 0,
      attendees: (data.attendees || []).map((a: any) => ({
        booking_id: a.bookingId || a.booking_id,
        name: a.name,
        phone: a.phone,
        ticket_type: a.ticketType || a.ticket_type,
        attendee_count: a.attendeeCount ?? a.attendee_count ?? 1,
        amount_paid: a.amountPaid ?? a.amount_paid ?? 0,
        status: a.status,
        booked_at: a.bookedAt || a.booked_at,
        checked_in: Boolean(a.checkedIn || a.checked_in),
        checked_in_at: a.checkedInAt || a.checked_in_at,
        coupon_used: a.couponUsed || a.coupon_used,
        refund_status: a.refundStatus || a.refund_status,
      })),
    };
  },

  // ── P3 Methods ──────────────────────────────────────────────────────────────

  async getPartners(category?: PartnerCategory): Promise<Partner[]> {
    const { data } = await api.get<Partner[]>('/v1/experiences/partners', {
      params: category ? { category } : undefined,
    });
    return Array.isArray(data) ? data : [];
  },

  async getPartner(id: string): Promise<Partner | null> {
    const { data } = await api.get<Partner>(`/v1/experiences/partners/${encodeURIComponent(id)}`);
    return data || null;
  },

  async getExperienceReviews(experienceId: string): Promise<ExperienceReview[]> {
    const { data } = await api.get<any[]>(`/v1/experiences/${encodeURIComponent(experienceId)}/reviews`);
    return (Array.isArray(data) ? data : []).map((r: any) => ({
      review_id: r.reviewId || r.review_id || String(r.id),
        experience_id: r.experienceId || r.experience_id || experienceId,
        reviewer_name: r.reviewerName || r.reviewer_name || 'Resident',
        reviewer_initials: r.reviewerInitials || r.reviewer_initials || 'RE',
        rating: r.rating || 5,
        title: r.title || '',
        body: r.body || '',
        attended_date: r.attendedDate || r.attended_date || '',
        created_at: r.createdAt || r.created_at || '',
        helpful_count: r.helpfulCount ?? r.helpful_count ?? 0,
        verified_attendee: Boolean(r.verifiedAttendee ?? r.verified_attendee),
        photos_count: r.photosCount ?? r.photos_count ?? 0,
      }));
  },

  async submitReview(req: ReviewRequest): Promise<ExperienceReview> {
    const { data } = await api.post<any>('/v1/experiences/reviews', {
      experienceId: req.experience_id,
      rating: req.rating,
      title: req.title,
      body: req.body,
      reviewerName: req.reviewer_name,
    });
    return {
      review_id: data.reviewId || data.review_id || String(data.id),
      experience_id: req.experience_id,
      reviewer_name: data.reviewerName || data.reviewer_name || req.reviewer_name || 'You',
      reviewer_initials: data.reviewerInitials || data.reviewer_initials || 'YO',
      rating: data.rating || req.rating,
      title: data.title || req.title,
      body: data.body || req.body,
      attended_date: data.attendedDate || data.attended_date || '',
      created_at: data.createdAt || data.created_at || new Date().toISOString(),
      helpful_count: data.helpfulCount ?? data.helpful_count ?? 0,
      verified_attendee: Boolean(data.verifiedAttendee ?? data.verified_attendee),
      photos_count: 0,
    };
  },

  async getCoachingSessions(sport?: string): Promise<CoachingSession[]> {
    const { data } = await api.get<any[]>('/v1/experiences/coaching', {
      params: sport ? { sport } : undefined,
    });
    return Array.isArray(data) ? data : [];
  },

  // ── P4 Mana Buddy AI ────────────────────────────────────────────────────────

  async getUserInterests(): Promise<InterestTag[]> {
    const { data } = await api.get<InterestTag[]>('/v1/experiences/buddy/interests');
    return Array.isArray(data) ? data : [];
  },

  async saveUserInterests(interests: InterestTag[]): Promise<void> {
    await api.put('/v1/experiences/buddy/interests', { interests });
  },

  async getBuddyRecommendations(interests: InterestTag[]): Promise<BuddyRecommendation[]> {
    const { data } = await api.post<BuddyRecommendation[]>('/v1/experiences/buddy/recommendations', { interests });
    return Array.isArray(data) ? data : [];
  },

  async buildItinerary(interests: InterestTag[], weekend: 'THIS' | 'NEXT'): Promise<ItineraryItem[]> {
    const { data } = await api.post<ItineraryItem[]>('/v1/experiences/buddy/itinerary', { interests, weekend });
    return Array.isArray(data) ? data : [];
  },

  async getInterestMatches(): Promise<InterestMatch[]> {
    const { data } = await api.get<InterestMatch[]>('/v1/experiences/buddy/matches');
    return Array.isArray(data) ? data : [];
  },

  async sendBuddyMessage(text: string): Promise<BuddyMessage> {
    const { data } = await api.post<BuddyMessage>('/v1/experiences/buddy/chat', { message: text });
    return data;
  },
};

// ── P4 Types ─────────────────────────────────────────────────────────────────

export type InterestTag =
  | 'CRICKET' | 'SWIMMING' | 'BADMINTON' | 'FOOTBALL' | 'TENNIS' | 'CYCLING'
  | 'YOGA' | 'FITNESS' | 'DANCE' | 'MEDITATION'
  | 'MOVIES' | 'MUSIC' | 'THEATRE' | 'COMEDY'
  | 'COOKING' | 'PHOTOGRAPHY' | 'ART_CRAFTS' | 'READING'
  | 'TREKKING' | 'TRAVEL' | 'GAMING' | 'KIDS_ACTIVITIES';

export interface ItineraryItem {
  experience_id: string;
  experience_title: string;
  emoji: string;
  backdrop_color: string;
  date: string;
  start_time: string;
  venue: string;
  venue_area: string;
  price?: number;
  is_free: boolean;
  notes?: string;
}

export interface BuddyMessage {
  id: string;
  role: 'user' | 'buddy';
  text: string;
  suggestions?: Experience[];
  itinerary?: ItineraryItem[];
  created_at: string;
}

export interface BuddyRecommendation {
  experience: Experience;
  reason: string;
  match_score: number;
}

export interface InterestMatch {
  resident_name: string;
  resident_initials: string;
  flat: string;
  shared_interests: InterestTag[];
  match_score: number;
  open_to_group: boolean;
}

export const INTEREST_META: Record<InterestTag, { label: string; emoji: string; category: string }> = {
  CRICKET:         { label: 'Cricket',        emoji: '🏏', category: 'Sports' },
  SWIMMING:        { label: 'Swimming',       emoji: '🏊', category: 'Sports' },
  BADMINTON:       { label: 'Badminton',      emoji: '🏸', category: 'Sports' },
  FOOTBALL:        { label: 'Football',       emoji: '⚽', category: 'Sports' },
  TENNIS:          { label: 'Tennis',         emoji: '🎾', category: 'Sports' },
  CYCLING:         { label: 'Cycling',        emoji: '🚴', category: 'Sports' },
  YOGA:            { label: 'Yoga',           emoji: '🧘', category: 'Wellness' },
  FITNESS:         { label: 'Fitness',        emoji: '💪', category: 'Wellness' },
  DANCE:           { label: 'Dance',          emoji: '💃', category: 'Wellness' },
  MEDITATION:      { label: 'Meditation',     emoji: '🌿', category: 'Wellness' },
  MOVIES:          { label: 'Movies',         emoji: '🎬', category: 'Entertainment' },
  MUSIC:           { label: 'Music',          emoji: '🎵', category: 'Entertainment' },
  THEATRE:         { label: 'Theatre',        emoji: '🎭', category: 'Entertainment' },
  COMEDY:          { label: 'Comedy',         emoji: '😂', category: 'Entertainment' },
  COOKING:         { label: 'Cooking',        emoji: '👨‍🍳', category: 'Hobbies' },
  PHOTOGRAPHY:     { label: 'Photography',    emoji: '📸', category: 'Hobbies' },
  ART_CRAFTS:      { label: 'Art & Crafts',   emoji: '🎨', category: 'Hobbies' },
  READING:         { label: 'Reading',        emoji: '📚', category: 'Hobbies' },
  TREKKING:        { label: 'Trekking',       emoji: '🥾', category: 'Adventure' },
  TRAVEL:          { label: 'Travel',         emoji: '✈️', category: 'Adventure' },
  GAMING:          { label: 'Gaming',         emoji: '🎮', category: 'Adventure' },
  KIDS_ACTIVITIES: { label: 'Kids Activities', emoji: '🧒', category: 'Family' },
};

// P4 service methods are mixed into experiencesService below

// ── Category Meta ────────────────────────────────────────────────────────────

export const CATEGORY_META: Record<ExperienceCategory | 'ALL', {
  label: string;
  emoji: string;
  color: string;
  bg: string;
  gradient: [string, string];
}> = {
  ALL:         { label: 'All',         emoji: '✨', color: '#4F46E5', bg: '#EEF2FF', gradient: ['#4338CA', '#4F46E5'] },
  MOVIES:      { label: 'Movies',      emoji: '🎬', color: '#1A1A2E', bg: '#E8E9F5', gradient: ['#1A1A2E', '#2D2D55'] },
  LIVE_EVENTS: { label: 'Live Events', emoji: '🎤', color: '#7C3AED', bg: '#F5F3FF', gradient: ['#6D28D9', '#7C3AED'] },
  SPORTS:      { label: 'Sports',      emoji: '🏆', color: '#059669', bg: '#ECFDF5', gradient: ['#047857', '#059669'] },
  KIDS_FAMILY: { label: 'Kids & Family', emoji: '👨‍👩‍👧', color: '#D97706', bg: '#FEF3C7', gradient: ['#B45309', '#D97706'] },
  WORKSHOPS:   { label: 'Workshops',   emoji: '🎓', color: '#0891B2', bg: '#ECFEFF', gradient: ['#0E7490', '#0891B2'] },
  OUTINGS:     { label: 'Outings',     emoji: '🌿', color: '#15803D', bg: '#DCFCE7', gradient: ['#166534', '#15803D'] },
  ONLINE:      { label: 'Online',      emoji: '💻', color: '#2563EB', bg: '#DBEAFE', gradient: ['#1D4ED8', '#2563EB'] },
};
