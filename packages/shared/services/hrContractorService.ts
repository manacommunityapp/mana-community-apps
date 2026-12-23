import api from './apiClient';

/** Contract-labour agencies and their workers: /api/v1/hr/contractors (society office, or the organisation's HR admins and managers). */
const BASE = '/v1/hr/contractors';

export interface ContractorAgency {
  id: number;
  organizationId: number;
  agencyName: string;
  agencyCode: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  gstNumber?: string | null;
  billingRatePerHour?: number | null;
  /** Most workers allowed on duty at once; 0 means no limit. */
  maxHeadcountQuota?: number | null;
  activeHeadcount: number;
  complianceStatus?: string | null;
  isActive: boolean;
}

export interface ContractorWorker {
  id: number;
  agencyId: number;
  agencyName: string;
  workerCode: string;
  fullName: string;
  phone?: string | null;
  category?: string | null;
  deployedSite?: string | null;
  shiftName?: string | null;
  kycVerified: boolean;
  dpdpConsentSigned: boolean;
  safetyTrainingPassed: boolean;
  status: 'ACTIVE' | 'INACTIVE' | string;
  onDuty: boolean;
  lastPunchTime?: string | null;
  biometricEnrolled: boolean;
}

export interface AgencyHours {
  agencyId: number;
  agencyName: string;
  billingPeriod: string;
  hours: number;
  hourlyRate: number;
  amount: number;
  /** Entries with no matching exit: not billed, worth checking with the agency. */
  unclosedShifts: number;
}

export interface AgencyInput {
  agencyName?: string;
  agencyCode?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstNumber?: string;
  billingRatePerHour?: number;
  maxHeadcountQuota?: number;
  complianceStatus?: string;
}

export interface WorkerInput {
  agencyId: number;
  workerCode?: string;
  fullName: string;
  phone?: string;
  category?: string;
  deployedSite?: string;
  shiftName?: string;
  kycVerified?: boolean;
  dpdpConsentSigned?: boolean;
  safetyTrainingPassed?: boolean;
}

export interface WorkerUpdate {
  phone?: string;
  category?: string;
  deployedSite?: string;
  shiftName?: string;
  kycVerified?: boolean;
  safetyTrainingPassed?: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
}

export const hrContractorService = {
  agencies: (orgId: number) =>
    api.get<ContractorAgency[]>(`${BASE}/${orgId}/agencies`).then((r) => r.data),
  createAgency: (orgId: number, body: AgencyInput) =>
    api.post<ContractorAgency>(`${BASE}/${orgId}/agencies`, body).then((r) => r.data),
  updateAgency: (orgId: number, agencyId: number, body: AgencyInput) =>
    api.put<ContractorAgency>(`${BASE}/${orgId}/agencies/${agencyId}`, body).then((r) => r.data),
  endAgency: (orgId: number, agencyId: number) =>
    api.delete<ContractorAgency>(`${BASE}/${orgId}/agencies/${agencyId}`).then((r) => r.data),
  workers: (orgId: number, agencyId?: number) =>
    api
      .get<ContractorWorker[]>(`${BASE}/${orgId}/workers`, { params: agencyId ? { agencyId } : undefined })
      .then((r) => r.data),
  addWorker: (orgId: number, body: WorkerInput) =>
    api.post<ContractorWorker>(`${BASE}/${orgId}/workers`, body).then((r) => r.data),
  updateWorker: (orgId: number, workerId: number, body: WorkerUpdate) =>
    api.put<ContractorWorker>(`${BASE}/${orgId}/workers/${workerId}`, body).then((r) => r.data),
  hours: (orgId: number, month: string) =>
    api.get<AgencyHours[]>(`${BASE}/${orgId}/billing`, { params: { month } }).then((r) => r.data),
};
