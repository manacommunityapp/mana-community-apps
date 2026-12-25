import api from './apiClient';

/** Supervisor punch and TimeGuard alerts (HR staff and managers). */

export interface TeamMember {
  employeeId: number;
  name: string;
  employeeCode?: string | null;
  designation?: string | null;
  /** NOT_IN, IN (checked in today), OUT (checked out today). */
  status: 'NOT_IN' | 'IN' | 'OUT';
  firstCheckIn?: string | null;
  lastCheckOut?: string | null;
}

export interface PunchResult {
  employeeId: number;
  name?: string | null;
  ok: boolean;
  message: string;
}

export interface TimeGuardAnomaly {
  id: string;
  anomalyType: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | string;
  personName?: string | null;
  personRole?: string | null;
  agencyName?: string | null;
  gateLocation?: string | null;
  forensicDetails?: string | null;
  status: 'FLAGGED' | 'INVESTIGATING' | 'APPROVED_EXCEPTION' | 'DISMISSED' | string;
  actionTaken?: string | null;
  estimatedLossAmount?: number | null;
  eventTimestamp: string;
}

export interface TimeGuardStats {
  totalAnomalies: number;
  criticalOpenCount: number;
  livenessFailures: number;
  quotaExceededCount: number;
  geoJumps: number;
  buddyPunches: number;
  offShiftAttempts: number;
  estimatedLossPrevented: number;
}

export type AlertDecision = 'INVESTIGATING' | 'APPROVED_EXCEPTION' | 'DISMISSED';

export const hrSupervisorService = {
  team: (orgId: number) =>
    api.get<TeamMember[]>(`/v1/hr/attendance/organizations/${orgId}/supervisor/team`).then((r) => r.data),
  punch: (orgId: number, body: { employeeIds: number[]; direction: 'IN' | 'OUT'; latitude: number; longitude: number; deviceId?: string }) =>
    api.post<PunchResult[]>(`/v1/hr/attendance/organizations/${orgId}/supervisor/punch`, body).then((r) => r.data),

  anomalies: (orgId: number) =>
    api.get<TimeGuardAnomaly[]>(`/v1/hr/timeguard/${orgId}/anomalies`).then((r) => r.data),
  stats: (orgId: number) =>
    api.get<TimeGuardStats>(`/v1/hr/timeguard/${orgId}/stats`).then((r) => r.data),
  resolve: (orgId: number, anomalyId: string, status: AlertDecision, actionTaken: string) =>
    api.post<TimeGuardAnomaly>(`/v1/hr/timeguard/${orgId}/anomalies/${anomalyId}/resolve`, { status, actionTaken })
      .then((r) => r.data),
};

/** Plain names for the alert types the server raises. */
export const ANOMALY_LABELS: Record<string, string> = {
  GEO_JUMP: 'Impossible travel between punches',
  OFF_SHIFT_ATTEMPT: 'Punch far outside the shift',
  FACE_LIVENESS_FAILED: 'Face check failed',
  BUDDY_PUNCH_SUSPECTED: 'Possible punch for someone else',
  AGENCY_QUOTA_EXCEEDED: 'Agency over its headcount limit',
};

export function anomalyLabel(type: string): string {
  return ANOMALY_LABELS[type] ?? type.toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** Open alerts first (critical before warnings), newest first within each. */
export function sortAlerts(list: TimeGuardAnomaly[]): TimeGuardAnomaly[] {
  const open = (a: TimeGuardAnomaly) => (a.status === 'FLAGGED' || a.status === 'INVESTIGATING' ? 0 : 1);
  const sev = (a: TimeGuardAnomaly) => (a.severity === 'CRITICAL' ? 0 : a.severity === 'WARNING' ? 1 : 2);
  return [...list].sort((a, b) => open(a) - open(b) || sev(a) - sev(b) || b.eventTimestamp.localeCompare(a.eventTimestamp));
}

/** Who can be punched for the chosen direction: in needs not-yet-in, out needs currently-in. */
export function eligibleFor(direction: 'IN' | 'OUT', m: TeamMember): boolean {
  return direction === 'IN' ? m.status === 'NOT_IN' : m.status === 'IN';
}
