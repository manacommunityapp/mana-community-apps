import api from './apiClient';
import { secureLog } from '@/security';
import type {
  ParkingSpotDto,
  ReserveSpotRequest,
  VisitorPassRequest,
  VisitorPassDto,
  EVChargerStationDto,
  EVChargingSessionDto,
  EVBookingRequest,
  EVChargingHistoryDto,
  ANPRLogDto,
  VehicleWhitelistDto,
  ParkingOccupancySummaryDto,
  ParkingMarketplaceListingDto,
  CreateMarketplaceListingRequest,
  ParkingMarketplaceBookingDto,
  BookMarketplaceSlotRequest,
  ParkingViolationReportDto,
  ReportViolationRequest,
  ParkingWaitlistEntryDto,
  ParkingSlotSwapRequestDto,
  ParkingAnalyticsSummaryDto,
  ResidentVehicleDto,
  ResidentVehicleRequest,
} from '@/types/parking';

export * from '@/types/parking';

export const parkingService = {
  // ── 1. Slot Allocation & Registry ─────────────────────────────────
  async getSpots(params?: { level?: string; type?: string; status?: string }): Promise<ParkingSpotDto[]> {
    const res = await api.get<ParkingSpotDto[]>('/parking/slots', { params });
    return Array.isArray(res.data) ? res.data : [];
  },

  async reserveSpot(req: ReserveSpotRequest): Promise<ParkingSpotDto> {
    const res = await api.post<ParkingSpotDto>('/parking/slots/reserve', req);
    return res.data;
  },

  async getOccupancySummary(): Promise<ParkingOccupancySummaryDto> {
    const res = await api.get<ParkingOccupancySummaryDto>('/parking/occupancy');
    return res.data;
  },

  // ── 2. Visitor Parking ────────────────────────────────────────────
  async getVisitorPasses(): Promise<VisitorPassDto[]> {
    const res = await api.get<VisitorPassDto[]>('/parking/visitor-pass');
    return Array.isArray(res.data) ? res.data : [];
  },

  async createVisitorPass(data: VisitorPassRequest): Promise<VisitorPassDto> {
    // No local fallback. A failure must reach the caller.
    const res = await api.post<VisitorPassDto>('/parking/visitor-pass', data);
    if (!res.data?.passCode) {
      throw new Error('Visitor pass was not issued. Nothing has been authorised at the gate.');
    }
    return res.data;
  },

  // ── 3. Temporary Parking Marketplace ★ ─────────────────────────────
  async getMarketplaceListings(): Promise<ParkingMarketplaceListingDto[]> {
    const res = await api.get<ParkingMarketplaceListingDto[]>('/parking/marketplace/listings');
    return Array.isArray(res.data) ? res.data : [];
  },

  async createMarketplaceListing(data: CreateMarketplaceListingRequest): Promise<ParkingMarketplaceListingDto> {
    const res = await api.post<ParkingMarketplaceListingDto>('/parking/marketplace/listings', data);
    return res.data;
  },

  async bookMarketplaceSlot(req: BookMarketplaceSlotRequest): Promise<ParkingMarketplaceBookingDto> {
    // No local fallback. A failure must reach the caller.
    const res = await api.post<ParkingMarketplaceBookingDto>('/parking/marketplace/book', req);
    if (!res.data?.bookingCode) {
      throw new Error('Booking was not confirmed. Nothing has been reserved and no gate access was granted.');
    }
    return res.data;
  },

  async getMyMarketplaceBookings(): Promise<ParkingMarketplaceBookingDto[]> {
    const res = await api.get<ParkingMarketplaceBookingDto[]>('/parking/marketplace/my-bookings');
    return Array.isArray(res.data) ? res.data : [];
  },

  // ── 4. Parking Violations & Enforcement ────────────────────────────
  async getViolations(): Promise<ParkingViolationReportDto[]> {
    const res = await api.get<ParkingViolationReportDto[]>('/parking/violations');
    return Array.isArray(res.data) ? res.data : [];
  },

  async reportViolation(req: ReportViolationRequest): Promise<ParkingViolationReportDto> {
    const res = await api.post<ParkingViolationReportDto>('/parking/violations', req);
    return res.data;
  },

  // ── 5. ANPR & Gate Whitelist ──────────────────────────────────────
  async getANPRLogs(search?: string, direction?: string): Promise<ANPRLogDto[]> {
    try {
      const res = await api.get<{ content?: any[] } | any[]>('/parking/anpr/events', { params: { page: 0, size: 50 } });
      const rows = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      return rows.map((row: any) => ({
        id: String(row.id), plateNumber: row.plateNumber, ocrConfidence: Math.round((row.confidence || 0) * 100),
        timestamp: row.createdAt, gateName: row.gateId, direction: row.direction === 'EXIT' ? 'EXIT' : 'ENTRY',
        category: row.matchedVehicleId ? 'RESIDENT' : row.matchedVisitorPassId ? 'VISITOR' : 'UNREGISTERED',
        ownerName: row.matchedResidentName, barrierLatencyMs: row.processingMs || 0,
        status: row.barrierAction === 'OPEN' ? 'CLEARED' : row.barrierAction === 'DENY' ? 'MANUAL_INTERVENTION' : 'FLAGGED',
      })) as ANPRLogDto[];
    } catch { return []; }
  },

  async overrideANPRAction(eventId: string | number, action: 'OPEN' | 'HOLD' | 'DENY'): Promise<unknown> {
    const res = await api.put(`/parking/anpr/events/${eventId}/override`, null, { params: { action } });
    return res.data;
  },

  async getVehicleWhitelist(): Promise<VehicleWhitelistDto[]> {
    try {
      const res = await api.get<VehicleWhitelistDto[]>('/parking/whitelist');
      if (Array.isArray(res.data)) return res.data;
    } catch {}
    return [];
  },

  async addVehicleToWhitelist(data: Partial<VehicleWhitelistDto>): Promise<VehicleWhitelistDto> {
    try {
      const res = await api.post<VehicleWhitelistDto>('/parking/whitelist', data);
      return res.data;
    } catch (err) { throw err; }
  },

  // ── Resident vehicle registry (live API; no demo fallback) ───────
  async getMyVehicles(): Promise<ResidentVehicleDto[]> {
    const res = await api.get<ResidentVehicleDto[]>('/parking/vehicles/mine');
    return Array.isArray(res.data) ? res.data : [];
  },

  async registerVehicle(data: ResidentVehicleRequest): Promise<ResidentVehicleDto> {
    const res = await api.post<ResidentVehicleDto>('/parking/vehicles', data);
    return res.data;
  },

  async updateVehicle(id: number, data: ResidentVehicleRequest): Promise<ResidentVehicleDto> {
    const res = await api.put<ResidentVehicleDto>(`/parking/vehicles/${id}`, data);
    return res.data;
  },

  async deleteVehicle(id: number): Promise<void> {
    await api.delete(`/parking/vehicles/${id}`);
  },

  // ── 6. EV Charging & Metering ─────────────────────────────────────
  async getEVStations(): Promise<EVChargerStationDto[]> {
    const res = await api.get<EVChargerStationDto[]>('/parking/ev/stations');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getEVChargingHistory(): Promise<EVChargingHistoryDto[]> {
    const res = await api.get<EVChargingHistoryDto[]>('/parking/ev/history');
    return Array.isArray(res.data) ? res.data : [];
  },

  async startEVCharging(stationId: string | number, vehicleNumber?: string): Promise<EVChargingSessionDto> {
    // Only the charger/server can open a session. A failure propagates rather than
    // showing a fabricated live session for a relay that was never engaged.
    const res = await api.post<EVChargingSessionDto>('/parking/ev/start', { stationId, vehicleNumber });
    return res.data;
  },

  async stopEVCharging(sessionId?: string): Promise<{ success: boolean; message: string; summary: { energyDeliveredKWh: number; totalCostINR: number; co2SavedKg: number } }> {
    // The billed summary (kWh and cost) is metered server-side — never fabricated.
    const res = await api.post('/parking/ev/stop', { sessionId });
    if (!res.data?.summary) {
      throw new Error('Charging session could not be stopped: no metered summary returned.');
    }
    return res.data;
  },

  async bookEVStation(req: EVBookingRequest): Promise<{ success: boolean; bookingCode: string }> {
    // Booking codes are server-issued; a client-minted code would be rejected at the bay.
    const res = await api.post('/parking/ev/book', req);
    if (!res.data?.bookingCode) {
      throw new Error('Bay reservation failed: the server did not return a booking code.');
    }
    return res.data;
  },

  async getActiveEVSession(): Promise<EVChargingSessionDto | null> {
    try {
      const res = await api.get<EVChargingSessionDto>('/parking/ev/active-session');
      return res.data ?? null;
    } catch (err: any) {
      if (err?.response?.status === 404) return null;
      throw err;
    }
  },

  // ── 7. Waitlist & Swaps ───────────────────────────────────────────
  async getWaitlist(): Promise<ParkingWaitlistEntryDto[]> {
    const res = await api.get<ParkingWaitlistEntryDto[]>('/parking/waitlist');
    return Array.isArray(res.data) ? res.data : [];
  },

  async joinWaitlist(data: { vehicleType: 'CAR' | 'BIKE' | 'EV'; preferredLevel: string }): Promise<ParkingWaitlistEntryDto> {
    const res = await api.post<ParkingWaitlistEntryDto>('/parking/waitlist', data);
    return res.data;
  },

  async getSwapRequests(): Promise<ParkingSlotSwapRequestDto[]> {
    const res = await api.get<ParkingSlotSwapRequestDto[]>('/parking/swaps');
    return Array.isArray(res.data) ? res.data : [];
  },

  async createSwapRequest(data: { targetSpotNumber: string; targetLevel: string; targetOwnerFlat: string; reason: string }): Promise<ParkingSlotSwapRequestDto> {
    const res = await api.post<ParkingSlotSwapRequestDto>('/parking/swaps', data);
    return res.data;
  },

  async getParkingAnalytics(): Promise<ParkingAnalyticsSummaryDto> {
    const res = await api.get<ParkingAnalyticsSummaryDto>('/parking/analytics');
    return res.data;
  },
};
