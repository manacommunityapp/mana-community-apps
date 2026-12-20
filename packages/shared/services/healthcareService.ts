import apiClient from './apiClient';

export interface PrescriptionFollowup {
  id: number;
  communityId: number;
  appointmentId: number;
  patientUserId: number;
  doctorId: number;
  medicationName: string;
  dosage?: string;
  durationDays?: number;
  followupDueDate: string;
  reminderSent: boolean;
  completed: boolean;
  completedAt?: string;
}

export interface Referral {
  id: number;
  communityId: number;
  referringDoctorId: number;
  patientUserId: number;
  referredToName: string;
  referredToType: string;
  specialization?: string;
  reason: string;
  urgency: string;
  referralDate: string;
  appointmentBooked: boolean;
  appointmentDate?: string;
  status: string;
  createdAt: string;
}

export interface ProviderCredential {
  id: number;
  communityId: number;
  providerId: number;
  credentialType: string;
  credentialNumber?: string;
  issuedBy?: string;
  issuedDate?: string;
  expiryDate: string;
  verified: boolean;
  alertSent30: boolean;
  alertSent7: boolean;
}

export interface DiagnosticsSla {
  id: number;
  communityId: number;
  partnerId: number;
  partnerName: string;
  testCategory: string;
  slaHours: number;
  reportDueAt: string;
  reportDeliveredAt?: string;
  orderId: number;
  patientUserId: number;
  breach: boolean;
  breachNotified: boolean;
}

const BASE = '/api/healthcare';

/** Roles the backend lets see the whole community's health records; everyone else sees their own. */
const HEALTH_OFFICE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'SOCIETY_ADMIN', 'COMMUNITY_ADMIN'];

export const isHealthOffice = (roles: string[]) =>
  roles.some(role => HEALTH_OFFICE_ROLES.includes(role.toUpperCase().replace(/^ROLE_/, '')));

export const healthcareService = {
  listFollowups: () => apiClient.get<PrescriptionFollowup[]>(`${BASE}/followups`).then(r => r.data),
  listFollowupsForPatient: (patientUserId: number) => apiClient.get<PrescriptionFollowup[]>(`${BASE}/followups/patient/${patientUserId}`).then(r => r.data),
  completeFollowup: (id: number) => apiClient.put<PrescriptionFollowup>(`${BASE}/followups/${id}/complete`, {}).then(r => r.data),
  listReferrals: () => apiClient.get<Referral[]>(`${BASE}/referrals`).then(r => r.data),
  listReferralsForPatient: (patientUserId: number) => apiClient.get<Referral[]>(`${BASE}/referrals/patient/${patientUserId}`).then(r => r.data),
  listCredentials: () => apiClient.get<ProviderCredential[]>(`${BASE}/credentials`).then(r => r.data),
  listDiagnosticBreaches: () => apiClient.get<DiagnosticsSla[]>(`${BASE}/diagnostics-sla/breaches`).then(r => r.data),
};
