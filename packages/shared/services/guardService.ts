import api from './apiClient';
import { secureLog } from '@/security';
import type { VisitorDto } from './visitorService';

// ── Types ────────────────────────────────────────────────────────

export type VisitorStatus = 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'DENIED';
export type IncidentStatus = 'OPEN' | 'ESCALATED' | 'RESOLVED';
export type IncidentPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type CheckpointStatus = 'COMPLETED' | 'PENDING' | 'SKIPPED';

export interface GuardVisitor {
  id: number;
  name: string;
  purpose: string;
  flat: string;
  vehicleNumber?: string;
  phone?: string;
  photoUrl?: string;
  expectedAt: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  status: VisitorStatus;
  preApproved: boolean;
  approvedBy?: string;
}

export interface GuardIncident {
  id: number;
  title: string;
  description: string;
  location: string;
  status: IncidentStatus;
  priority: IncidentPriority;
  reportedAt: string;
  reportedBy: string;
  resolvedAt?: string;
  assignedTo?: string;
}

export interface PatrolCheckpoint {
  id: number;
  name: string;
  location: string;
  order: number;
  scannedAt?: string;
  status: CheckpointStatus;
}

export interface PatrolSession {
  id: number;
  startedAt: string;
  endedAt?: string;
  checkpoints: PatrolCheckpoint[];
  guardName: string;
}

export interface GuardDashboardStats {
  visitorsToday: number;
  pendingEntry: number;
  vehiclesIn: number;
  deliveries: number;
  openIncidents: number;
}

// ── Mapping: backend VisitorDto → GuardVisitor ──────────────────

function mapVisitorDtoToGuard(dto: VisitorDto): GuardVisitor {
  return {
    id: dto.id,
    name: dto.visitorName,
    purpose: dto.purpose,
    flat: dto.flatNumber ?? '',
    vehicleNumber: dto.vehicleNumber,
    phone: dto.visitorPhone,
    expectedAt: dto.expectedAt ?? dto.createdAt ?? '',
    checkedInAt: dto.checkedInAt,
    checkedOutAt: dto.checkedOutAt,
    status: (dto.status as VisitorStatus) ?? 'EXPECTED',
    preApproved: dto.status === 'EXPECTED' && !!dto.residentId,
    approvedBy: dto.residentName,
  };
}

// ── Service Implementation ──────────────────────────────────────

export const guardService = {
  getDashboardStats: async (): Promise<GuardDashboardStats> => {
    try {
      const res = await api.get<GuardDashboardStats>('/guard/stats');
      if (res.data) return res.data;
    } catch {}

    try {
      const visitors = await guardService.getVisitors();
      const incidents = await guardService.getIncidents();
      const today = new Date().toISOString().split('T')[0];
      const todayVisitors = visitors.filter(v => v.expectedAt.startsWith(today));
      return {
        visitorsToday: todayVisitors.length,
        pendingEntry: visitors.filter(v => v.status === 'EXPECTED').length,
        vehiclesIn: visitors.filter(v => v.status === 'CHECKED_IN' && v.vehicleNumber).length,
        deliveries: visitors.filter(v =>
          v.purpose.toLowerCase().includes('delivery') &&
          v.expectedAt.startsWith(today)
        ).length,
        openIncidents: incidents.filter(i => i.status !== 'RESOLVED').length,
      };
    } catch (err) {
      secureLog.warn('GuardService: Live stats unavailable, using fallback', err);
      return {
        visitorsToday: 0,
        pendingEntry: 0,
        vehiclesIn: 0,
        deliveries: 0,
        openIncidents: 0,
      };
    }
  },

  getVisitors: async (): Promise<GuardVisitor[]> => {
    try {
      const res = await api.get<VisitorDto[]>('/guard/visitors');
      if (res.data && res.data.length > 0) return res.data.map(mapVisitorDtoToGuard);
    } catch {}

    try {
      const res = await api.get<VisitorDto[]>('/visitors');
      if (res.data && res.data.length > 0) return res.data.map(mapVisitorDtoToGuard);
      return [];
    } catch (err) {
      secureLog.warn('GuardService: Live visitors unavailable, using fallback', err);
      return [];
    }
  },

  checkInVisitor: async (id: number): Promise<void> => {
    try {
      await api.put(`/guard/visitors/${id}/check-in`, {});
      return;
    } catch {}

    try {
      await api.put(`/visitors/${id}/check-in`, {});
    } catch (err) {
      secureLog.warn(`GuardService: Check-in for visitor ${id} failed`, err);
      throw err;
    }
  },

  checkOutVisitor: async (id: number): Promise<void> => {
    try {
      await api.put(`/guard/visitors/${id}/check-out`);
      return;
    } catch {}

    try {
      await api.put(`/visitors/${id}/check-out`);
    } catch (err) {
      secureLog.warn(`GuardService: Check-out for visitor ${id} failed`, err);
      throw err;
    }
  },

  denyVisitor: async (id: number): Promise<void> => {
    try {
      await api.put(`/guard/visitors/${id}/deny`);
      return;
    } catch {}

    try {
      await api.put(`/visitors/${id}/reject`);
    } catch (err) {
      secureLog.warn(`GuardService: Reject for visitor ${id} failed`, err);
      throw err;
    }
  },

  getIncidents: async (): Promise<GuardIncident[]> => {
    try {
      const res = await api.get<GuardIncident[]>('/guard/incidents');
      if (res.data && res.data.length > 0) return res.data;
    } catch {}

    try {
      const res = await api.get<GuardIncident[]>('/security/incidents');
      if (res.data && res.data.length > 0) return res.data;
      return [];
    } catch (err) {
      secureLog.warn('GuardService: Live incidents unavailable, using fallback', err);
      return [];
    }
  },

  createIncident: async (data: Omit<GuardIncident, 'id' | 'reportedAt' | 'status'>): Promise<GuardIncident> => {
    try {
      const res = await api.post<GuardIncident>('/guard/incidents', data);
      return res.data;
    } catch {}

    try {
      const res = await api.post<GuardIncident>('/security/incidents', data);
      return res.data;
    } catch (err) {
      secureLog.warn('GuardService: Create incident failed, saving locally', err);
      throw err;
    }
  },

  updateIncidentStatus: async (id: number, status: IncidentStatus): Promise<void> => {
    try {
      await api.patch(`/guard/incidents/${id}/status`, null, { params: { status } });
      return;
    } catch {}

    try {
      await api.patch(`/security/incidents/${id}/status`, null, { params: { status } });
    } catch (err) {
      secureLog.warn(`GuardService: Update incident ${id} status failed`, err);
      throw err;
    }
  },

  getPatrolSession: async (): Promise<PatrolSession> => {
    try {
      const res = await api.post<PatrolSession>('/guard/patrol/session', {});
      if (res.data) return res.data;
    } catch {}

    try {
      const res = await api.post<PatrolSession>('/security/patrol/session', {});
      if (res.data) return res.data;
      return { id: 0, startedAt: '', checkpoints: [], guardName: '' };
    } catch (err) {
      secureLog.warn('GuardService: Live patrol session unavailable, using fallback', err);
      return { id: 0, startedAt: '', checkpoints: [], guardName: '' };
    }
  },

  scanCheckpoint: async (checkpointId: number): Promise<void> => {
    try {
      await api.post('/guard/patrol/scan', { checkpointId });
      return;
    } catch {}

    try {
      await api.post('/security/patrol/scan', { checkpointId });
    } catch (err) {
      secureLog.warn(`GuardService: Scan checkpoint ${checkpointId} failed`, err);
      throw err;
    }
  },

  raiseAlert: async (message: string): Promise<void> => {
    try {
      await api.post('/guard/alerts', { message });
      return;
    } catch {}

    try {
      await api.post('/security/alerts', { message });
    } catch (err) {
      secureLog.warn('GuardService: Broadcast alert failed', err);
      throw err;
    }
  },

  getSosAlerts: async (): Promise<Array<{ id: number; type: string; location?: string; status: string }>> => {
    try {
      const res = await api.get('/emergency/sos/active');
      return res.data ?? [];
    } catch {
      return [];
    }
  },

  triggerSos: async (payload: { type: string; location?: string; notes?: string }): Promise<{ id: number; status: string }> => {
    // Server-owned incident. A failure here means no SOS exists — let it propagate.
    const res = await api.post('/emergency/sos', { incidentType: payload.type, location: payload.location, description: payload.notes });
    return res.data;
  },

  resolveSos: async (id: number): Promise<boolean> => {
    await api.post(`/emergency/sos/${id}/resolve`);
    return true;
  },

  startPatrolSession: async (): Promise<PatrolSession> => {
    try {
      const res = await api.post<PatrolSession>('/guard/patrol/start');
      if (res.data) return res.data;
    } catch {}
    const res = await api.post<PatrolSession>('/security/patrol/start');
    return res.data;
  },

  endPatrolSession: async (sessionId: number): Promise<void> => {
    try {
      await api.post(`/guard/patrol/${sessionId}/end`);
      return;
    } catch {}
    try {
      await api.post(`/security/patrol/${sessionId}/end`);
    } catch {}
  },

  skipCheckpoint: async (checkpointId: number): Promise<void> => {
    try {
      await api.post('/guard/patrol/skip', { checkpointId });
      return;
    } catch {}
    try {
      await api.post('/security/patrol/skip', { checkpointId });
    } catch {}
  },
};
