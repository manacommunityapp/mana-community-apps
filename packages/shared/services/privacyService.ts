import apiClient from './apiClient';
import type { UserPrivacySettingsDto, UserDataExportDto, DataDeletionRequestDto } from '@/types/api';

/** The purposes the server's consent list offers and accepts (PrivacyController's catalog). */
export type ConsentPurposeCode =
  | 'ESSENTIAL'
  | 'PUSH_NOTIFICATIONS'
  | 'MARKETING'
  | 'ANALYTICS'
  | 'THIRD_PARTY_SHARING'
  | 'BIOMETRIC'
  | 'HEALTH_RECORDS';

export interface ConsentRecord {
  id: number;
  purposeCode: ConsentPurposeCode;
  purposeName: string;
  action: 'GRANTED' | 'REVOKED';
  grantedAt?: string;
  revokedAt?: string;
  noticeVersion: string;
  isMandatory: boolean;
}

export interface RightsRequest {
  id: number;
  requestType: 'ACCESS' | 'CORRECTION' | 'ERASURE' | 'PORTABILITY' | 'GRIEVANCE';
  status: 'PENDING' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  details?: string;
  response?: string;
  createdAt: string;
  dueDate: string;
  completedAt?: string;
}

export interface HealthAccessEntry {
  id: number;
  accessorType: string;
  accessorName?: string;
  accessType: 'VIEW' | 'DOWNLOAD' | 'SHARE' | 'DISCLOSE' | 'EXPORT';
  recordType: string;
  purpose?: string;
  accessedAt: string;
}

/** A data-rights request as the server stores it. */
interface ServerRightsRequest {
  id: number;
  rightType: string;
  status: string;
  description?: string | null;
  adminNotes?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  dueBy?: string | null;
}

function toRightsRequest(r: ServerRightsRequest): RightsRequest {
  return {
    id: r.id,
    requestType: r.rightType as RightsRequest['requestType'],
    status: r.status as RightsRequest['status'],
    details: r.description ?? undefined,
    response: r.adminNotes ?? undefined,
    createdAt: r.createdAt ?? '',
    dueDate: r.dueBy ?? '',
    completedAt: r.status === 'COMPLETED' ? r.updatedAt ?? undefined : undefined,
  };
}

export const privacyService = {
  async getConsents(): Promise<ConsentRecord[]> {
    const { data } = await apiClient.get<{ id: ConsentPurposeCode; title: string; required: boolean; granted: boolean; updatedAt?: string | null }[]>('/privacy/consents');
    return data.map((row, index) => ({
      id: index,
      purposeCode: row.id,
      purposeName: row.title,
      action: row.granted ? 'GRANTED' : 'REVOKED',
      grantedAt: row.granted ? row.updatedAt ?? undefined : undefined,
      revokedAt: row.granted ? undefined : row.updatedAt ?? undefined,
      noticeVersion: '',
      isMandatory: row.required,
    }));
  },

  async grantConsent(purposeCode: ConsentPurposeCode): Promise<void> {
    await apiClient.post('/privacy/consents', { purpose: purposeCode, granted: true });
  },

  async revokeConsent(purposeCode: ConsentPurposeCode): Promise<void> {
    await apiClient.delete(`/privacy/consents/${purposeCode}`);
  },

  async getRightsRequests(): Promise<RightsRequest[]> {
    const { data } = await apiClient.get<ServerRightsRequest[]>('/privacy/data-rights');
    return (Array.isArray(data) ? data : []).map(toRightsRequest);
  },

  async submitRightsRequest(type: RightsRequest['requestType'], details: string): Promise<RightsRequest> {
    const { data } = await apiClient.post<{ id: number; status: string; rightType: string; dueBy: string }>(
      '/privacy/data-rights', { rightType: type, description: details });
    return toRightsRequest({ id: data.id, rightType: data.rightType, status: data.status, description: details, dueBy: data.dueBy, createdAt: new Date().toISOString() });
  },

  /** Who has read your health records. */
  async getHealthAccessLog(): Promise<HealthAccessEntry[]> {
    const { data } = await apiClient.get<HealthAccessEntry[]>('/privacy/health-access-log');
    return Array.isArray(data) ? data : [];
  },

  async getSettings(): Promise<UserPrivacySettingsDto> {
    const { data } = await apiClient.get<UserPrivacySettingsDto>('/privacy/settings');
    return data;
  },

  async updateSettings(settings: UserPrivacySettingsDto): Promise<UserPrivacySettingsDto> {
    const { data } = await apiClient.put<UserPrivacySettingsDto>('/privacy/settings', settings);
    return data;
  },

  async getDeletionStatus(): Promise<DataDeletionRequestDto[]> {
    const { data } = await apiClient.get<DataDeletionRequestDto[]>('/privacy/deletion-request/status');
    return Array.isArray(data) ? data : [];
  },

  async exportMyData(): Promise<UserDataExportDto> {
    const { data } = await apiClient.get<UserDataExportDto>('/privacy/my-data');
    return data;
  },

  async requestDeletion(reason: string): Promise<DataDeletionRequestDto> {
    const { data } = await apiClient.post<DataDeletionRequestDto>('/privacy/deletion-request', { reason });
    return data;
  },

  async cancelDeletion(requestId: number): Promise<void> {
    await apiClient.post('/privacy/deletion-request/cancel', { requestId });
  },
};
