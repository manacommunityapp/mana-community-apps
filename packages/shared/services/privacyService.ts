import apiClient from './apiClient';
import type { UserPrivacySettingsDto, UserDataExportDto, DataDeletionRequestDto } from '@/types/api';

export type ConsentPurposeCode =
  | 'ESSENTIAL'
  | 'PUSH_NOTIFICATIONS'
  | 'MARKETING'
  | 'ANALYTICS'
  | 'THIRD_PARTY_SHARING'
  | 'BIOMETRIC'
  | 'HEALTH_RECORDS'
  | 'CAREGIVER_ACCESS';

export interface ConsentRecord {
  purposeCode: ConsentPurposeCode;
  purposeName: string;
  description: string;
  action: 'GRANTED' | 'REVOKED';
  /** When the user last changed it; empty if they never did. */
  updatedAt?: string;
  isMandatory: boolean;
}

export interface RightsRequest {
  id: number;
  requestType: 'ACCESS' | 'CORRECTION' | 'ERASURE' | 'PORTABILITY' | 'GRIEVANCE' | 'NOMINATION';
  status: 'PENDING' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  details?: string;
  response?: string;
  createdAt: string;
  dueDate: string;
}

export interface HealthAccessEntry {
  id: number;
  accessorName: string;
  byPatient: boolean;
  recordType: string;
  accessedAt: string;
}

// What the backend sends

interface ConsentRow {
  id: ConsentPurposeCode;
  title: string;
  description: string;
  required: boolean;
  granted: boolean;
  updatedAt?: string | null;
}

interface RightsRow {
  id: number;
  rightType: RightsRequest['requestType'];
  status: RightsRequest['status'];
  description?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  dueBy: string;
}

export const privacyService = {
  getConsents: (): Promise<ConsentRecord[]> =>
    apiClient.get<ConsentRow[]>('/privacy/consents').then(r => r.data.map(row => ({
      purposeCode: row.id,
      purposeName: row.title,
      description: row.description,
      action: row.granted ? 'GRANTED' as const : 'REVOKED' as const,
      updatedAt: row.updatedAt ?? undefined,
      isMandatory: row.required,
    }))),

  grantConsent: (purpose: ConsentPurposeCode): Promise<void> =>
    apiClient.post('/privacy/consents', { purpose, granted: true, collectionPoint: 'MOBILE' }).then(() => {}),

  revokeConsent: (purpose: ConsentPurposeCode): Promise<void> =>
    apiClient.delete(`/privacy/consents/${purpose}`).then(() => {}),

  getRightsRequests: (): Promise<RightsRequest[]> =>
    apiClient.get<RightsRow[]>('/privacy/data-rights').then(r => r.data.map(row => ({
      id: row.id,
      requestType: row.rightType,
      status: row.status,
      details: row.description ?? undefined,
      response: row.adminNotes ?? undefined,
      createdAt: row.createdAt,
      dueDate: row.dueBy,
    }))),

  submitRightsRequest: (type: RightsRequest['requestType'], details: string): Promise<void> =>
    apiClient.post('/privacy/data-rights', { rightType: type, description: details }).then(() => {}),

  getHealthAccessLog: (): Promise<HealthAccessEntry[]> =>
    apiClient.get<HealthAccessEntry[]>('/privacy/health-access-log').then(r => r.data),

  getSettings: (): Promise<UserPrivacySettingsDto> =>
    apiClient.get<UserPrivacySettingsDto>('/privacy/settings').then(r => r.data),

  updateSettings: (settings: UserPrivacySettingsDto): Promise<UserPrivacySettingsDto> =>
    apiClient.put<UserPrivacySettingsDto>('/privacy/settings', settings).then(r => r.data),

  getDeletionStatus: (): Promise<DataDeletionRequestDto[]> =>
    apiClient.get<DataDeletionRequestDto[]>('/privacy/deletion-request/status').then(r => r.data),

  exportMyData: (): Promise<UserDataExportDto> =>
    apiClient.get<UserDataExportDto>('/privacy/my-data').then(r => r.data),

  requestDeletion: (reason: string): Promise<DataDeletionRequestDto> =>
    apiClient.post<DataDeletionRequestDto>('/privacy/deletion-request', { reason }).then(r => r.data),

  cancelDeletion: (requestId: number): Promise<void> =>
    apiClient.post('/privacy/deletion-request/cancel', { requestId }).then(() => {}),
};
