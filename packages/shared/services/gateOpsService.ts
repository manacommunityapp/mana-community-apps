import api from './apiClient';

export interface MaterialPass {
  id: number;
  direction: 'IN' | 'OUT';
  description: string;
  items?: string | null;
  vehicleNumber?: string | null;
  carrierName?: string | null;
  expectedDate: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CLEARED' | 'CANCELLED';
  requestedByName?: string | null;
  flatNumber?: string | null;
}

export interface UtilityVehicle {
  id: number;
  vehicleType: string;
  vehicleNumber: string;
  driverName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  enteredAt: string;
  exitedAt?: string | null;
}

export interface UtilityVehicleInput {
  vehicleType: string;
  vehicleNumber: string;
  driverName?: string;
  driverPhone?: string;
  supplier?: string;
  quantity?: number;
  unit?: string;
}

export interface ResidentIdentity {
  userId: number;
  fullName: string;
  flatNumber?: string | null;
  tower?: string | null;
  role?: string | null;
}

export interface AdmittedGuest {
  guestName: string;
  residentName?: string | null;
  flatNumber?: string | null;
  recurring?: boolean;
}

export interface GroupGuestView {
  id: number;
  name: string;
  vehicleNumber?: string | null;
  checkedIn: boolean;
  checkedInAt?: string | null;
  hasEntryPhoto: boolean;
}

export interface GroupEntry {
  inviteId: number;
  title: string;
  eventDate?: string | null;
  status: string;
  hostName?: string | null;
  flatNumber?: string | null;
  totalGuests: number;
  checkedInCount: number;
  guests: GroupGuestView[];
}

export interface InsideVisitor {
  id: number;
  visitorName: string;
  flatNumber?: string | null;
  vehicleNumber?: string | null;
  checkedInAt?: string | null;
  towerArrivedAt?: string | null;
}

export interface PlateHit {
  id: number;
  name: string;
  category?: string | null;
  vehicleNumber?: string | null;
  flatNumber?: string | null;
  matchedOn?: string | null;
}

export interface AmenityEntry {
  id: number;
  bookingNumber: string;
  resourceName?: string | null;
  bookedBy?: string | null;
  flatNumber?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  guests?: number | null;
  status: string;
  paymentStatus?: string | null;
  mayEnter: boolean;
  holdReason?: string | null;
}

export const UTILITY_VEHICLE_TYPES = ['WATER_TANKER', 'DIESEL_SUPPLY', 'GARBAGE', 'SEPTIC', 'GAS', 'OTHER'] as const;

/** The gate desk's tools: guest codes, material passes, utility vehicles, resident identity, patrol tags. */
export const gateOpsService = {
  async admitGuest(passCode: string, gate?: string): Promise<AdmittedGuest> {
    const res = await api.post<AdmittedGuest>('/visitors/guest-pass/scan', { passCode: passCode.trim(), gate });
    return res.data;
  },

  async lookupMaterialPass(code: string): Promise<MaterialPass> {
    const res = await api.get<MaterialPass>(`/gate/material-passes/lookup?code=${encodeURIComponent(code.trim())}`);
    return res.data;
  },

  async clearMaterialPass(passCode: string, note?: string, gate?: string): Promise<MaterialPass> {
    const res = await api.post<MaterialPass>('/gate/material-passes/clear', { passCode: passCode.trim(), note, gate });
    return res.data;
  },

  async verifyResident(code: string): Promise<ResidentIdentity> {
    const res = await api.post<ResidentIdentity>('/gate/resident-id/verify', { code: code.trim() });
    return res.data;
  },

  /** The signed, short-lived code a resident shows at the gate. */
  async myResidentCode(): Promise<{ code: string; expiresAt: string }> {
    const res = await api.get<{ code: string; expiresAt: string }>('/gate/resident-id');
    return res.data;
  },

  async vehiclesInside(): Promise<UtilityVehicle[]> {
    const res = await api.get<UtilityVehicle[]>('/gate/utility-vehicles/inside');
    return Array.isArray(res.data) ? res.data : [];
  },

  async logVehicleEntry(input: UtilityVehicleInput): Promise<UtilityVehicle> {
    const res = await api.post<UtilityVehicle>('/gate/utility-vehicles', input);
    return res.data;
  },

  async logVehicleExit(id: number): Promise<UtilityVehicle> {
    const res = await api.put<UtilityVehicle>(`/gate/utility-vehicles/${id}/exit`, {});
    return res.data;
  },

  /** A patrol checkpoint is checked in by the code read from its QR or NFC tag. */
  async scanPatrolTag(tagCode: string): Promise<void> {
    await api.post('/guard/patrol/scan', { tagCode: tagCode.trim() });
  },

  /** Look up a group of guests arriving together by the code the host shared. */
  async lookupGroup(code: string): Promise<GroupEntry> {
    const res = await api.get<GroupEntry>(`/visitors/group-invites/gate/${encodeURIComponent(code.trim())}`);
    return res.data;
  },

  /** Admit one member of a group, with the photo the guard took at the gate (optional). */
  async admitGroupGuest(inviteId: number, guestId: number, photo?: string): Promise<GroupEntry> {
    const res = await api.put<GroupEntry>(`/visitors/group-invites/${inviteId}/guests/${guestId}/check-in`, photo ? { photo } : {});
    return res.data;
  },

  /** Visitors who are inside but not yet confirmed at the tower checkpoint. */
  async awaitingTower(flatPrefix?: string): Promise<InsideVisitor[]> {
    const q = flatPrefix?.trim() ? `?flatPrefix=${encodeURIComponent(flatPrefix.trim())}` : '';
    const res = await api.get<InsideVisitor[]>(`/visitor-passes/awaiting-tower${q}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async confirmAtTower(passId: number): Promise<InsideVisitor> {
    const res = await api.put<InsideVisitor>(`/visitor-passes/${passId}/tower-arrival`, {});
    return res.data;
  },

  /** Fuzzy plate search: the last digits are enough. */
  async searchPlate(query: string): Promise<PlateHit[]> {
    const res = await api.get<PlateHit[]>(`/v1/gate/search?q=${encodeURIComponent(query.trim())}&limit=10`);
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Bookings for today at the amenities. */
  async amenityToday(): Promise<AmenityEntry[]> {
    const res = await api.get<AmenityEntry[]>('/resource-booking/bookings/gate/today');
    return Array.isArray(res.data) ? res.data : [];
  },

  async amenityLookup(code: string): Promise<AmenityEntry> {
    const res = await api.get<AmenityEntry>(`/resource-booking/bookings/gate/${encodeURIComponent(code.trim())}`);
    return res.data;
  },

  async amenityCheckIn(code: string): Promise<AmenityEntry> {
    const res = await api.put<AmenityEntry>(`/resource-booking/bookings/gate/${encodeURIComponent(code.trim())}/check-in`, {});
    return res.data;
  },

  async amenityCheckOut(code: string): Promise<AmenityEntry> {
    const res = await api.put<AmenityEntry>(`/resource-booking/bookings/gate/${encodeURIComponent(code.trim())}/check-out`, {});
    return res.data;
  },
};
