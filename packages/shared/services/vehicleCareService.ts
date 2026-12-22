import { apiClient } from './apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type VehicleType = 'CAR' | 'BIKE' | 'SUV' | 'TRUCK';
export type ServiceType = 'EXTERIOR_WASH' | 'FULL_WASH' | 'DEEP_CLEAN' | 'PREMIUM_DETAIL' | 'STEAM_CLEAN' | 'INTERIOR_CLEAN';
export type BookingStatus =
  | 'DRAFT' | 'PENDING_PAYMENT' | 'CONFIRMED' | 'ASSIGNED'
  | 'EN_ROUTE' | 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED'
  | 'CANCELLED' | 'PAYMENT_FAILED' | 'NO_SHOW' | 'DISPUTED'
  | 'REFUND_PENDING' | 'REFUNDED';
export type PlanFrequency = 'WEEKLY' | 'MONTHLY';
/** PENDING_PAYMENT: subscribed but not paid yet; the plan starts when payment goes through. */
export type PlanStatus = 'PENDING_PAYMENT' | 'ACTIVE' | 'PAUSED' | 'CANCELLED' | 'EXPIRED';

export interface VehicleProfile {
  id: string;
  nickname: string;
  type: VehicleType;
  make: string;
  model: string;
  color: string;
  plateNumber: string;
  isDefault: boolean;
  imageEmoji: string;
}

export interface ServiceAddon {
  id: string;
  name: string;
  description: string;
  price: number;
  durationMins: number;
}

export interface ServiceCatalogItem {
  id: string;
  serviceType: ServiceType;
  name: string;
  description: string;
  emoji: string;
  basePrice: number;
  communityPrice: number;
  durationMins: number;
  vehicleTypes: VehicleType[];
  addons: ServiceAddon[];
  popular: boolean;
  gradientColors: [string, string];
  /** A wash plan covers this service's price. */
  planEligible: boolean;
}

export interface TimeSlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  available: boolean;
  remaining: number;
}

export interface VehicleCareBooking {
  id: string;
  bookingNumber: string;
  vehicleId: string;
  vehicleDisplay: string;
  serviceId: string;
  serviceName: string;
  serviceEmoji: string;
  addonIds: string[];
  addonNames: string[];
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  status: BookingStatus;
  quotedPrice: number;
  paidAmount: number;
  /** Still to pay; 0 once paid or when a plan wash covered it. */
  amountDue: number;
  /** The plan whose wash covered the service. */
  planId?: string;
  technicianName?: string;
  technicianPhone?: string;
  eta?: string;
  completedAt?: string;
  rating?: number;
  reviewText?: string;
  canCancel: boolean;
  canRate: boolean;
  createdAt: string;
}

export interface WashPlan {
  id: string;
  name: string;
  frequency: PlanFrequency;
  servicesIncluded: ServiceType[];
  creditsTotal: number;
  creditsUsed: number;
  price: number;
  nextRenewalDate: string;
  nextServiceDate?: string;
  status: PlanStatus;
  vehicleId: string;
  vehicleDisplay: string;
}

export interface WashPlanCatalog {
  id: string;
  name: string;
  frequency: PlanFrequency;
  serviceType: ServiceType;
  creditsPerCycle: number;
  price: number;
  savingsPercent: number;
  emoji: string;
  popular: boolean;
}

export interface VendorJob {
  id: string;
  bookingNumber: string;
  residentName: string;
  address: string;
  vehicleDisplay: string;
  serviceName: string;
  addonNames: string[];
  scheduledDate: string;
  scheduledTime: string;
  status: BookingStatus;
  amount: number;
  technicianName?: string;
  checklistCompleted?: boolean;
}

export interface CreateBookingRequest {
  vehicleId: string;
  serviceId: string;
  addonIds: string[];
  slotId: string;
  location: string;
  /** Use a wash from this plan for the service; add-ons are still paid for. */
  planId?: string;
}

export interface SubscribePlanRequest {
  planCatalogId: string;
  vehicleId: string;
}

// ── Response mappers ─────────────────────────────────────────────────────────

const EMOJI_BY_NAME: [string, string][] = [
  ['exterior wash', '💧'],
  ['full', '🚿'],
  ['interior deep', '✨'],
  ['premium', '💎'],
  ['steam', '♨️'],
  ['interior only', '🪑'],
];

const EMOJI_BY_TYPE: Record<string, string> = {
  CAR: '🚗', BIKE: '🛵', SUV: '🚙', TRUCK: '🚐',
};

function mapAddon(raw: any): ServiceAddon {
  return {
    id: String(raw.id),
    name: raw.name || '',
    description: raw.description ?? raw.name ?? '',
    price: Number(raw.price || 0),
    durationMins: raw.durationMinutes ?? raw.durationMins ?? 0,
  };
}

function mapCatalogItem(raw: any): ServiceCatalogItem {
  const lc = (raw.name ?? '').toLowerCase();
  const emoji = raw.emoji || EMOJI_BY_NAME.find(([k]) => lc.includes(k))?.[1] || (raw.name?.includes('Full') ? '🚿' : '💧');
  return {
    id: String(raw.id),
    serviceType: (raw.serviceType ?? raw.name?.toUpperCase().replace(/\s+/g, '_') ?? 'FULL_WASH') as ServiceType,
    name: raw.name || 'Vehicle Service',
    description: raw.description ?? '',
    emoji,
    basePrice: Number(raw.basePrice || 0),
    communityPrice: Number(raw.communityPrice ?? raw.basePrice ?? 0),
    durationMins: raw.durationMinutes ?? raw.durationMins ?? 30,
    vehicleTypes: raw.vehicleTypes ?? ['CAR', 'SUV', 'BIKE'],
    addons: (raw.addons ?? []).map(mapAddon),
    popular: Boolean(raw.isPopular ?? raw.popular ?? false),
    gradientColors: [raw.gradientStart ?? '#4F46E5', raw.gradientEnd ?? '#6366F1'],
    planEligible: Boolean(raw.planEligible),
  };
}

function mapVehicle(raw: any): VehicleProfile {
  const type: VehicleType = (raw.vehicleType ?? raw.type ?? 'CAR') as VehicleType;
  return {
    id: String(raw.id),
    nickname: raw.nickname || 'My Vehicle',
    type,
    make: raw.make || '',
    model: raw.model || '',
    color: raw.color ?? '',
    plateNumber: raw.plateNumber || '',
    isDefault: Boolean(raw.isDefault ?? raw.default ?? raw.setAsDefault),
    imageEmoji: EMOJI_BY_TYPE[type] ?? (type === 'BIKE' ? '🛵' : '🚗'),
  };
}

function mapSlot(raw: any): TimeSlot {
  const available = raw.available ?? (raw.bookedCount !== undefined && raw.totalCapacity !== undefined ? raw.bookedCount < raw.totalCapacity : true);
  const remaining = raw.remaining ?? Math.max(0, (raw.totalCapacity ?? 1) - (raw.bookedCount ?? 0));
  return {
    id: String(raw.id),
    date: raw.slotDate ?? raw.date ?? '',
    startTime: raw.startTime ? (raw.startTime.length > 5 ? raw.startTime.substring(0, 5) : raw.startTime) : '09:00',
    endTime: raw.endTime ? (raw.endTime.length > 5 ? raw.endTime.substring(0, 5) : raw.endTime) : '10:00',
    available: Boolean(available),
    remaining: Number(remaining),
  };
}

function mapBooking(b: any): VehicleCareBooking {
  const addonNames = b.addonNames || (b.addons || []).map((a: any) => a.name) || [];
  const serviceEmoji = b.serviceEmoji || (b.serviceName?.includes('Full') ? '🚿' : '💧');
  return {
    id: String(b.id),
    bookingNumber: b.bookingNumber || `VC-${b.id}`,
    vehicleId: String(b.vehicleId || ''),
    vehicleDisplay: b.vehicleDisplay || `${b.vehicleNickname || 'Vehicle'} • ${b.vehiclePlate || ''}`,
    serviceId: String(b.serviceId || ''),
    serviceName: b.serviceName || 'Vehicle Service',
    serviceEmoji,
    addonIds: b.addonIds || (b.addons || []).map((a: any) => String(a.id)),
    addonNames,
    date: b.date || b.scheduledDate || '',
    startTime: b.startTime ? (b.startTime.length > 5 ? b.startTime.substring(0, 5) : b.startTime) : '09:00',
    endTime: b.endTime ? (b.endTime.length > 5 ? b.endTime.substring(0, 5) : b.endTime) : '10:00',
    location: b.location || b.locationNotes || '',
    status: (b.status || 'CONFIRMED') as BookingStatus,
    quotedPrice: Number(b.quotedPrice ?? b.totalAmount ?? 0),
    paidAmount: Number(b.paidAmount ?? 0),
    amountDue: Number(b.amountDue ?? (b.status === 'PENDING_PAYMENT' ? b.totalAmount : 0) ?? 0),
    planId: b.planId != null ? String(b.planId) : undefined,
    technicianName: b.technicianName,
    technicianPhone: b.technicianPhone,
    eta: b.etaMinutes ? `${b.etaMinutes} mins` : b.eta,
    rating: b.rating,
    reviewText: b.reviewText,
    canCancel: b.canCancel ?? ['PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED'].includes(b.status),
    canRate: b.canRate ?? (b.status === 'COMPLETED' && !b.rating),
    createdAt: b.createdAt || '',
  };
}

function mapPlan(p: any): WashPlan {
  return {
    id: String(p.id),
    name: p.name || p.planName || 'Wash Plan',
    frequency: (p.frequency || p.frequencyLabel || 'MONTHLY') as PlanFrequency,
    servicesIncluded: (p.servicesIncluded || ['FULL_WASH']) as ServiceType[],
    creditsTotal: Number(p.creditsTotal || 4),
    creditsUsed: Number(p.creditsUsed || 0),
    price: Number(p.price || 0),
    nextRenewalDate: p.nextRenewalDate || p.endDate || '',
    status: (p.status || 'ACTIVE') as PlanStatus,
    vehicleId: String(p.vehicleId || ''),
    vehicleDisplay: (p.vehicleDisplay || `${p.vehicleNickname || ''} ${p.vehiclePlate || ''}`).trim() || 'Vehicle',
  };
}

function mapPlanCatalog(c: any): WashPlanCatalog {
  return {
    id: String(c.id),
    name: c.name || 'Wash Plan',
    frequency: (c.frequency || c.frequencyLabel || 'MONTHLY') as PlanFrequency,
    serviceType: (c.serviceType || 'FULL_WASH') as ServiceType,
    creditsPerCycle: Number(c.creditsPerCycle || c.washesPerMonth || 4),
    price: Number(c.price || 0),
    savingsPercent: Number(c.savingsPercent || 0),
    emoji: c.emoji || '🚗',
    popular: Boolean(c.popular || c.isPopular),
  };
}

function mapVendorJob(j: any): VendorJob {
  return {
    id: String(j.id),
    bookingNumber: j.bookingNumber || `VC-${j.id}`,
    residentName: j.residentName || j.vehicleNickname || 'Resident',
    address: j.address || j.location || j.locationNotes || 'Flat',
    vehicleDisplay: j.vehicleDisplay || `${j.vehiclePlate || ''}`,
    serviceName: j.serviceName || 'Wash',
    addonNames: j.addonNames || [],
    scheduledDate: j.scheduledDate || j.date || '',
    scheduledTime: j.scheduledTime || j.startTime || '',
    status: (j.status || 'CONFIRMED') as BookingStatus,
    amount: Number(j.amount ?? j.totalAmount ?? j.paidAmount ?? 0),
    technicianName: j.technicianName,
    checklistCompleted: Boolean(j.checklistCompleted),
  };
}

function extractList(res: any): any[] {
  const d = res?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.content)) return d.content;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(res?.content)) return res.content;
  return [];
}

// ── Service ───────────────────────────────────────────────────────────────────

export const vehicleCareService = {
  // Vehicle Profiles
  getMyVehicles: async (): Promise<VehicleProfile[]> => {
    const res = await apiClient.get('/vehicle-care/vehicles');
    return extractList(res).map(mapVehicle);
  },

  addVehicle: async (data: Omit<VehicleProfile, 'id'>): Promise<VehicleProfile> => {
    const res = await apiClient.post('/vehicle-care/vehicles', {
      nickname: data.nickname,
      vehicleType: data.type,
      make: data.make,
      model: data.model,
      color: data.color,
      plateNumber: data.plateNumber,
      setAsDefault: data.isDefault,
    });
    return mapVehicle((res.data as any)?.data ?? res.data);
  },

  updateVehicle: async (id: string, data: Partial<VehicleProfile>): Promise<VehicleProfile> => {
    const res = await apiClient.put(`/vehicle-care/vehicles/${id}`, {
      ...(data.nickname && { nickname: data.nickname }),
      ...(data.type && { vehicleType: data.type }),
      ...(data.make && { make: data.make }),
      ...(data.model && { model: data.model }),
      ...(data.color !== undefined && { color: data.color }),
      ...(data.plateNumber && { plateNumber: data.plateNumber }),
      ...(data.isDefault !== undefined && { setAsDefault: data.isDefault }),
    });
    return mapVehicle((res.data as any)?.data ?? res.data);
  },

  deleteVehicle: async (id: string): Promise<void> => {
    await apiClient.delete(`/vehicle-care/vehicles/${id}`);
  },

  setDefaultVehicle: async (id: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/vehicles/${id}/default`);
  },

  // Catalog
  getServiceCatalog: async (): Promise<ServiceCatalogItem[]> => {
    const res = await apiClient.get('/vehicle-care/catalog');
    return extractList(res).map(mapCatalogItem);
  },

  // Availability — backend expects from + to (ISO date range); pass same date for single-day view
  getAvailableSlots: async (date: string, _serviceId?: string): Promise<TimeSlot[]> => {
    const res = await apiClient.get('/vehicle-care/slots', { params: { from: date, to: date } });
    return extractList(res).map(mapSlot);
  },

  // Bookings
  createBooking: async (req: CreateBookingRequest): Promise<VehicleCareBooking> => {
    const payload = {
      vehicleId: isNaN(Number(req.vehicleId)) ? req.vehicleId : Number(req.vehicleId),
      serviceId: isNaN(Number(req.serviceId)) ? req.serviceId : Number(req.serviceId),
      slotId: isNaN(Number(req.slotId)) ? req.slotId : Number(req.slotId),
      addonIds: (req.addonIds || []).map(id => isNaN(Number(id)) ? id : Number(id)),
      locationNotes: req.location,
      planId: req.planId ? Number(req.planId) : undefined,
    };
    const res = await apiClient.post('/vehicle-care/bookings', payload);
    const b = (res.data as any)?.data || res.data;
    return mapBooking(b);
  },

  getMyBookings: async (): Promise<VehicleCareBooking[]> => {
    const res = await apiClient.get('/vehicle-care/bookings', { params: { filter: 'all', page: 0, size: 50 } });
    return extractList(res).map(mapBooking);
  },

  cancelBooking: async (id: string, _reason?: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/bookings/${id}/cancel`);
  },

  rateBooking: async (id: string, rating: number, review?: string): Promise<void> => {
    await apiClient.post(`/vehicle-care/bookings/${id}/review`, { rating, reviewText: review || '' });
  },

  // Wash Plans
  getMyPlans: async (): Promise<WashPlan[]> => {
    const res = await apiClient.get('/vehicle-care/plans');
    return extractList(res).map(mapPlan);
  },

  getPlanCatalog: async (): Promise<WashPlanCatalog[]> => {
    const res = await apiClient.get('/vehicle-care/plans/catalog');
    return extractList(res).map(mapPlanCatalog);
  },

  subscribePlan: async (req: SubscribePlanRequest): Promise<WashPlan> => {
    const payload = {
      planCatalogId: isNaN(Number(req.planCatalogId)) ? req.planCatalogId : Number(req.planCatalogId),
      vehicleId: isNaN(Number(req.vehicleId)) ? req.vehicleId : Number(req.vehicleId),
    };
    const res = await apiClient.post('/vehicle-care/plans/subscribe', payload);
    const p = (res.data as any)?.data || res.data;
    return mapPlan(p);
  },

  pausePlan: async (id: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/plans/${id}/status`, null, { params: { status: 'PAUSED' } });
  },

  resumePlan: async (id: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/plans/${id}/status`, null, { params: { status: 'ACTIVE' } });
  },

  cancelPlan: async (id: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/plans/${id}/status`, null, { params: { status: 'CANCELLED' } });
  },

  // Vendor / Technician
  /** open: paid jobs nobody has taken in the societies you serve; active: yours; history: finished. */
  getVendorJobs: async (filter: 'open' | 'active' | 'history' = 'active'): Promise<VendorJob[]> => {
    const res = await apiClient.get('/vehicle-care/vendor/jobs', { params: { filter } });
    return extractList(res).map(mapVendorJob);
  },

  /** Take an open job. Fails if another technician took it first. */
  acceptJob: async (id: string): Promise<void> => {
    await apiClient.post(`/vehicle-care/vendor/jobs/${id}/accept`);
  },

  /** Give a job back to the open queue before starting it. */
  releaseJob: async (id: string): Promise<void> => {
    await apiClient.patch(`/vehicle-care/vendor/jobs/${id}/status`, null, { params: { status: 'CONFIRMED' } });
  },

  updateJobStatus: async (id: string, status: BookingStatus): Promise<void> => {
    await apiClient.patch(`/vehicle-care/vendor/jobs/${id}/status`, null, { params: { status } });
  },

  completeJob: async (id: string, _checklistCompleted: boolean): Promise<void> => {
    await apiClient.patch(`/vehicle-care/vendor/jobs/${id}/status`, null, { params: { status: 'COMPLETED' } });
  },
};
