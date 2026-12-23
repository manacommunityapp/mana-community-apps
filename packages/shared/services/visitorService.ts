import api, { isServerUnreachable } from './apiClient';
import { gateHeaders } from './gateIdentity';
import { gatePassState } from './gatePassState';
import { offlineGateEngine } from './offlineGateEngine';

/** Keeps whether the server refused the action or was never reached. */
export class VisitorActionError extends Error {
  constructor(message: string, public readonly serverUnreachable: boolean) {
    super(message);
    this.name = 'VisitorActionError';
  }
}

/** Stops a pass already used online from being accepted again if this tablet then goes offline. */
async function rememberEntry(passId: number | undefined): Promise<void> {
  if (passId == null) return;
  await offlineGateEngine.markPassUsed('VISITOR_PASS', passId).catch(() => undefined);
  await gatePassState.record(passId, 'CHECKED_IN').catch(() => undefined);
}

export type VisitorType = 'GUEST' | 'DELIVERY' | 'CAB' | 'SERVICE' | 'FAMILY' | 'FRIEND' | 'CONTRACTOR' | 'COURIER' | 'VENDOR' | 'EVENT_GUEST' | 'OTHER';
export type VisitorStatus = 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'DENIED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';

export interface VisitorDto {
  /** Missing when `groupInvite` is true. */
  id: number;
  /** The code belongs to a group, which is admitted one guest at a time in Gate tools. */
  groupInvite?: boolean;
  passCode: string;
  visitorName: string;
  visitorPhone?: string;
  vehicleNumber?: string;
  purpose: string;
  passType: VisitorType | string;
  status: VisitorStatus | string;
  expectedAt?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  flatNumber?: string;
  residentId?: number;
  residentName?: string;
  communityId?: number;
  createdAt?: string;
  otpOnCreation?: string;
  otpExpiresAt?: string;
  gateIn?: string;
  gateOut?: string;
  guardIn?: string;
  guardOut?: string;
  visitorPhoto?: string;
}

export interface PreApproveVisitorRequest {
  visitorName: string;
  visitorPhone?: string;
  vehicleNumber?: string;
  purpose?: string;
  passType: VisitorType | string;
  expectedAt?: string;
  flatNumber?: string;
  validFrom?: string;
  validUntil?: string;
}

export interface VisitorAuditLogDto {
  id: number;
  passId?: number;
  passCode?: string;
  action: string;
  performedBy?: string;
  role?: string;
  gate?: string;
  notes?: string;
  timestamp?: string;
}

export interface VisitorAnalyticsDto {
  totalToday?: number;
  currentlyInside?: number;
  pendingExpected?: number;
  deniedToday?: number;
  peakHour?: string;
  typeBreakdown?: Record<string, number>;
}

export const visitorService = {
  async getVisitors(params?: { status?: string }): Promise<VisitorDto[]> {
    try {
      const res = await api.get<VisitorDto[]>('/visitors', { params });
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async getActivePasses(): Promise<VisitorDto[]> {
    try {
      const res = await api.get<VisitorDto[]>('/visitors/active');
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  /** Throws on failure, so a lost connection never looks like an empty day. */
  async getTodaysPasses(): Promise<VisitorDto[]> {
    const res = await api.get<VisitorDto[]>('/visitors/today');
    return res.data ?? [];
  },

  async getMyVisitors(): Promise<VisitorDto[]> {
    const res = await api.get<VisitorDto[]>('/visitors/mine');
    return res.data ?? [];
  },

  async getPendingApprovals(): Promise<VisitorDto[]> {
    try {
      const res = await api.get<VisitorDto[]>('/visitors/pending');
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async getByPassCode(passCode: string): Promise<VisitorDto> {
    const res = await api.get<VisitorDto>(`/visitors/code/${encodeURIComponent(passCode)}`);
    return res.data;
  },

  async getById(id: number): Promise<VisitorDto> {
    const res = await api.get<VisitorDto>(`/visitors/${id}`);
    return res.data;
  },

  async preApprove(data: PreApproveVisitorRequest): Promise<VisitorDto> {
    try {
      const res = await api.post<VisitorDto>('/visitors/pre-approve', data);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to pre-approve visitor. Please try again.');
    }
  },

  async createWalkIn(data: PreApproveVisitorRequest): Promise<VisitorDto> {
    try {
      const res = await api.post<VisitorDto>('/visitors/walk-in', data);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to create walk-in pass. Please try again.');
    }
  },

  async approve(id: number): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/approve`);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to approve visitor.');
    }
  },

  /** The server records the gate from this tablet and the guard from the login. */
  async checkIn(id: number, visitorPhoto?: string): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/check-in`, { visitorPhoto }, { headers: await gateHeaders() });
      await rememberEntry(id);
      return res.data;
    } catch (err: any) {
      throw new VisitorActionError(
        err?.response?.data?.message || 'Check-in failed. Please try again.',
        isServerUnreachable(err),
      );
    }
  },

  async checkInByCode(passCode: string): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/code/${encodeURIComponent(passCode)}/check-in`, null, { headers: await gateHeaders() });
      await rememberEntry(res.data?.id);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Check-in by code failed. Please verify the pass code.');
    }
  },

  async checkOut(id: number): Promise<VisitorDto> {
    try {
      const res = await api.put<VisitorDto>(`/visitors/${id}/check-out`, null, { headers: await gateHeaders() });
      await gatePassState.record(id, 'CHECKED_OUT').catch(() => undefined);
      return res.data;
    } catch (err: any) {
      throw new VisitorActionError(
        err?.response?.data?.message || 'Check-out failed. Please try again.',
        isServerUnreachable(err),
      );
    }
  },

  async denyEntry(id: number): Promise<VisitorDto> {
    try {
      // Turning a visitor away at the gate: works for approved visitors too, unlike a resident's reject.
      const res = await api.put<VisitorDto>(`/visitors/${id}/deny`);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to deny entry.');
    }
  },

  async verifyPass(query: string): Promise<VisitorDto> {
    const res = await api.get<VisitorDto>('/visitors/verify', {
      params: { query },
      // Short, so a guard on a bad connection moves to the saved passes quickly.
      timeout: 8_000,
    });
    return res.data;
  },

  async getAnalytics(): Promise<VisitorAnalyticsDto> {
    try {
      const res = await api.get<VisitorAnalyticsDto>('/visitors/analytics');
      return res.data;
    } catch {
      return {};
    }
  },

  async getAuditLogs(): Promise<VisitorAuditLogDto[]> {
    try {
      const res = await api.get<VisitorAuditLogDto[]>('/visitors/audit-logs');
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  async generateDeliveryOtp(flat: string, company: string): Promise<{ maskedPhone: string }> {
    try {
      const res = await api.post<{ maskedPhone: string }>('/visitors/delivery-otp/generate', { flat, company });
      return res.data;
    } catch (err: any) {
      // Only the backend can send an OTP to the resident. A misconfigured route must
      // surface as a failure, never as a fake masked number.
      throw new Error(err?.response?.data?.message || 'Failed to send OTP to resident.');
    }
  },

  async verifyDeliveryOtp(flat: string, otp: string): Promise<void> {
    try {
      await api.post('/visitors/delivery-otp/verify', { flat, otp });
    } catch (err: any) {
      // Never accept an OTP locally — a 404/405 from a misconfigured route would
      // otherwise admit any delivery on a guessed 6-digit code.
      throw new Error(err?.response?.data?.message || 'OTP verification failed. Please try again.');
    }
  },
};
