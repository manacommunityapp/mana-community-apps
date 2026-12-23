import { apiClient } from './apiClient';
import type { DiagnosticsSla } from './healthcareService';

export type NoShowStatus = 'PENDING' | 'CONFIRMED_NO_SHOW' | 'EXCUSED' | 'DISPUTED';
export type DiagnosticsStatus = 'ORDERED' | 'SAMPLE_COLLECTED' | 'IN_PROGRESS' | 'RESULTS_READY' | 'DELIVERED';
export type ReferralStatus = 'ISSUED' | 'ACCEPTED' | 'COMPLETED' | 'EXPIRED';
export type CredentialStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'REVOKED';

export interface DiagnosticsOrderDto {
  id: number;
  partnerName: string;
  testNames: string;
  orderedAt: string;
  expectedAt: string;
  status: DiagnosticsStatus;
  slaHours: number;
  slaBreached: boolean;
  resultsUrl?: string;
  completedAt?: string;
}

export interface DoctorReferralDto {
  id: number;
  referringDoctorId: number;
  specialty: string;
  reason: string;
  status: ReferralStatus;
  referredAt: string;
  acceptedAt?: string;
  completedAt?: string;
  expiresAt: string;
}

export interface CaregiverConsentDto {
  id: number;
  patientUserId: number;
  patientName?: string;
  caregiverUserId: number;
  caregiverName: string;
  relationship: string;
  canViewRecords: boolean;
  canBookAppointments: boolean;
  canReceiveReports: boolean;
  grantedAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface GrantCaregiverConsentRequest {
  caregiverUserId: number;
  caregiverName: string;
  relationship: string;
  canViewRecords: boolean;
  canBookAppointments: boolean;
  canReceiveReports: boolean;
}

export interface ExpiringCredentialDto {
  id: number;
  doctorId: number;
  credentialType: string;
  credentialNumber?: string;
  issuingBody?: string;
  expiryDate: string;
  status: CredentialStatus;
}

export interface AppointmentNoShowDto {
  id: number;
  appointmentId: number;
  patientUserId: number;
  status: NoShowStatus;
  noShowFee: number;
  feeWaived: boolean;
  createdAt: string;
}

/** A caregiver consent as the backend stores it. */
interface CaregiverConsentRecord {
  id: number;
  patientUserId: number;
  patientName?: string | null;
  caregiverUserId: number;
  caregiverName: string;
  relationship: string;
  consentScope: string;
  validFrom: string;
  validUntil?: string | null;
  revoked: boolean;
}

const SCOPES = {
  canViewRecords: 'VIEW_RECORDS',
  canBookAppointments: 'BOOK_APPOINTMENTS',
  canReceiveReports: 'RECEIVE_REPORTS',
} as const;

const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function toConsent(record: CaregiverConsentRecord): CaregiverConsentDto {
  const scopes = (record.consentScope ?? '').split(',').map(s => s.trim());
  return {
    id: record.id,
    patientUserId: record.patientUserId,
    patientName: record.patientName ?? undefined,
    caregiverUserId: record.caregiverUserId,
    caregiverName: record.caregiverName,
    relationship: record.relationship,
    canViewRecords: scopes.includes(SCOPES.canViewRecords),
    canBookAppointments: scopes.includes(SCOPES.canBookAppointments),
    canReceiveReports: scopes.includes(SCOPES.canReceiveReports),
    grantedAt: record.validFrom,
    expiresAt: record.validUntil ?? undefined,
    isActive: !record.revoked,
  };
}

/** The backend tracks when a report is due and delivered, not the steps in between. */
function toOrder(record: DiagnosticsSla & { createdAt: string }): DiagnosticsOrderDto {
  return {
    id: record.id,
    partnerName: record.partnerName,
    testNames: record.testCategory,
    orderedAt: record.createdAt,
    expectedAt: record.reportDueAt,
    status: record.reportDeliveredAt ? 'DELIVERED' : 'ORDERED',
    slaHours: record.slaHours,
    slaBreached: record.breach,
    completedAt: record.reportDeliveredAt ?? undefined,
  };
}

export const healthcareOpsService = {
  // Patient's diagnostics orders
  getDiagnosticsOrders: (patientId: number): Promise<DiagnosticsOrderDto[]> =>
    apiClient.get<(DiagnosticsSla & { createdAt: string })[]>(`/healthcare/diagnostics/patient/${patientId}`).then(r => r.data.map(toOrder)),

  // Patient's referrals
  getReferrals: (patientId: number): Promise<DoctorReferralDto[]> =>
    apiClient.get<DoctorReferralDto[]>(`/healthcare/referrals/patient/${patientId}`).then(r => r.data),

  // Caregiver consent (patient manages)
  getCaregiverConsents: (patientId: number): Promise<CaregiverConsentDto[]> =>
    apiClient.get<CaregiverConsentRecord[]>(`/healthcare/caregiver-consent?patientId=${patientId}`).then(r => r.data.map(toConsent)),

  /** Consents that patients have given to the signed-in user. */
  getConsentsGivenToMe: (): Promise<CaregiverConsentDto[]> =>
    apiClient.get<CaregiverConsentRecord[]>('/healthcare/caregiver-consent').then(r => r.data.map(toConsent)),

  grantCaregiverConsent: (req: GrantCaregiverConsentRequest): Promise<CaregiverConsentDto> =>
    apiClient.post<CaregiverConsentRecord>('/healthcare/caregiver-consent', {
      caregiverUserId: req.caregiverUserId,
      caregiverName: req.caregiverName,
      relationship: req.relationship,
      consentScope: (Object.keys(SCOPES) as (keyof typeof SCOPES)[]).filter(key => req[key]).map(key => SCOPES[key]).join(','),
      validFrom: toLocalDate(new Date()),
    }).then(r => toConsent(r.data)),

  revokeCaregiverConsent: (id: number): Promise<void> =>
    apiClient.delete(`/healthcare/caregiver-consent/${id}`).then(() => {}),

  // Admin: expiring provider credentials
  getExpiringCredentials: (communityId: number, days = 30): Promise<ExpiringCredentialDto[]> =>
    apiClient.get<ExpiringCredentialDto[]>(`/healthcare/credentials/expiring?communityId=${communityId}&days=${days}`).then(r => r.data),

  // Doctor no-shows
  getNoShows: (doctorId: number): Promise<AppointmentNoShowDto[]> =>
    apiClient.get<AppointmentNoShowDto[]>(`/healthcare/no-shows?doctorId=${doctorId}`).then(r => r.data),
};
