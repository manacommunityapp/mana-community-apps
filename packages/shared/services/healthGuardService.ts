import apiClient from './apiClient';
import { withServerMessage } from './homeServicesService';
import type {
  HealthProfileDto,
  EmergencyContactDto,
  EmergencyIncidentDto,
  TriggerSosRequest,
  WearableDeviceDto,
  WearableHealthEventDto,
  HealthProviderStatusDto,
  HealthDataConsentDto,
  HealthObservationDto,
  HealthObservationBatchRequest,
  ProviderConnectUrlResponse,
  ProviderSyncResponse,
} from '../types/healthguard';

const BASE = '/api/healthguard';

export const healthGuardService = {
  async getProfile(): Promise<HealthProfileDto | null> {
    const res = await apiClient.get<HealthProfileDto>(`${BASE}/profile`);
    return res.status === 204 ? null : (res.data ?? null);
  },

  async saveProfile(dto: HealthProfileDto): Promise<HealthProfileDto> {
    const res = await apiClient.put<HealthProfileDto>(`${BASE}/profile`, dto);
    return res.data;
  },

  async getContacts(): Promise<EmergencyContactDto[]> {
    const res = await apiClient.get<EmergencyContactDto[]>(`${BASE}/contacts`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async addContact(dto: EmergencyContactDto): Promise<EmergencyContactDto> {
    // Only the server can persist a contact the SOS flow will actually notify.
    // A contact saved only to a local cache would never be alerted during a real emergency.
    const res = await apiClient.post<EmergencyContactDto>(`${BASE}/contacts`, dto);
    return res.data;
  },

  async updateContact(id: number, dto: EmergencyContactDto): Promise<EmergencyContactDto> {
    const res = await apiClient.put<EmergencyContactDto>(`${BASE}/contacts/${id}`, dto);
    return res.data;
  },

  async deleteContact(id: number): Promise<void> {
    await apiClient.delete(`${BASE}/contacts/${id}`);
  },

  async triggerSos(request: TriggerSosRequest): Promise<EmergencyIncidentDto> {
    // Only the server can open an incident and notify contacts. If this call fails,
    // zero alerts were sent — never fabricate an ACTIVE incident or an alertsSent count.
    const res = await apiClient.post<EmergencyIncidentDto>(`${BASE}/sos`, request);
    return res.data;
  },

  async getActiveIncident(): Promise<EmergencyIncidentDto | null> {
    const res = await apiClient.get<EmergencyIncidentDto>(`${BASE}/incidents/active`);
    return res.status === 204 ? null : (res.data ?? null);
  },

  async getIncidentHistory(): Promise<EmergencyIncidentDto[]> {
    const res = await apiClient.get<EmergencyIncidentDto[]>(`${BASE}/incidents`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async resolveIncident(id: number, notes?: string): Promise<EmergencyIncidentDto> {
    // Resolving an emergency is a security action — only the server may record it.
    const res = await apiClient.put<EmergencyIncidentDto>(`${BASE}/incidents/${id}/resolve`, { notes });
    return res.data;
  },

  async cancelIncident(id: number): Promise<EmergencyIncidentDto> {
    const res = await apiClient.put<EmergencyIncidentDto>(`${BASE}/incidents/${id}/cancel`, {});
    return res.data;
  },

  // Phase 2 — Community Responders
  async getMyResponderProfile(): Promise<any> {
    try {
      const res = await apiClient.get(`${BASE}/responder/me`);
      return res.status === 204 ? null : res.data;
    } catch { return null; }
  },

  async registerAsResponder(dto: { skills: string; certifications: string; phoneNumber: string }): Promise<any> {
    const res = await apiClient.post(`${BASE}/responder/register`, dto);
    return res.data;
  },

  async updateResponderStatus(status: string): Promise<any> {
    const res = await apiClient.put(`${BASE}/responder/status`, { status });
    return res.data;
  },

  async getAvailableRespondersCount(): Promise<number> {
    try {
      const res = await apiClient.get<{ count: number }>(`${BASE}/responders/count`);
      return res.data?.count ?? 0;
    } catch { return 0; }
  },

  // Phase 2 — Ambulance Booking
  async bookAmbulance(req: {
    pickupAddress: string; destinationAddress: string;
    patientName: string; patientPhone: string; emergencyDescription: string; incidentId?: number;
  }): Promise<any> {
    const res = await withServerMessage(apiClient.post(`${BASE}/ambulance`, req));
    return res.data;
  },

  async getActiveAmbulanceBooking(): Promise<any> {
    try {
      const res = await apiClient.get(`${BASE}/ambulance/active`);
      return res.status === 204 ? null : res.data;
    } catch { return null; }
  },

  async getAmbulanceHistory(): Promise<any[]> {
    try {
      const res = await apiClient.get(`${BASE}/ambulance`);
      return res.data ?? [];
    } catch { return []; }
  },

  async cancelAmbulanceBooking(id: number): Promise<any> {
    const res = await apiClient.put(`${BASE}/ambulance/${id}/cancel`, {});
    return res.data;
  },

  // Phase 4 — Wearable Devices
  async getWearableDevices(): Promise<WearableDeviceDto[]> {
    try {
      const res = await apiClient.get<WearableDeviceDto[]>(`${BASE}/wearables`);
      return res.data ?? [];
    } catch { return []; }
  },

  async registerWearableDevice(dto: WearableDeviceDto): Promise<WearableDeviceDto> {
    const res = await apiClient.post<WearableDeviceDto>(`${BASE}/wearables`, dto);
    return res.data;
  },

  async removeWearableDevice(id: number): Promise<void> {
    await apiClient.delete(`${BASE}/wearables/${id}`);
  },

  // Phase 4 — Wearable Health Events
  async getRecentWearableEvents(): Promise<WearableHealthEventDto[]> {
    try {
      const res = await apiClient.get<WearableHealthEventDto[]>(`${BASE}/wearables/events`);
      return res.data ?? [];
    } catch { return []; }
  },

  async submitWearableEvent(dto: WearableHealthEventDto): Promise<WearableHealthEventDto> {
    const res = await apiClient.post<WearableHealthEventDto>(`${BASE}/wearables/events`, dto);
    return res.data;
  },

  // Provider Adapters & OAuth Sync
  async getWearableProviders(): Promise<HealthProviderStatusDto[]> {
    try {
      const res = await apiClient.get<HealthProviderStatusDto[]>(`${BASE}/wearables/providers`);
      return Array.isArray(res.data) ? res.data : [];
    } catch { return []; }
  },

  async createProviderConnectUrl(provider: string, redirectUri: string): Promise<ProviderConnectUrlResponse> {
    const res = await apiClient.post<ProviderConnectUrlResponse>(
      `${BASE}/wearables/providers/${provider}/connect-url`,
      { redirectUri },
    );
    return res.data;
  },

  async completeProviderOAuth(
    provider: string,
    code: string,
    state: string,
    redirectUri: string,
  ): Promise<HealthProviderStatusDto> {
    const res = await apiClient.post<HealthProviderStatusDto>(
      `${BASE}/wearables/providers/${provider}/oauth-callback`,
      { code, state, redirectUri },
    );
    return res.data;
  },

  async syncWearableProvider(provider: string): Promise<ProviderSyncResponse> {
    const res = await apiClient.post<ProviderSyncResponse>(`${BASE}/wearables/providers/${provider}/sync`, {});
    return res.data;
  },

  async disconnectWearableProvider(provider: string): Promise<void> {
    await apiClient.delete(`${BASE}/wearables/providers/${provider}`);
  },

  // Health Data Consents & Observations
  async getHealthConsents(): Promise<HealthDataConsentDto[]> {
    try {
      const res = await apiClient.get<HealthDataConsentDto[]>(`${BASE}/health-data/consents`);
      return Array.isArray(res.data) ? res.data : [];
    } catch { return []; }
  },

  async saveHealthConsents(
    provider: string,
    consentVersion: string,
    grantedScopes: string[],
  ): Promise<HealthDataConsentDto[]> {
    const res = await apiClient.put<HealthDataConsentDto[]>(`${BASE}/health-data/consents`, {
      provider,
      consentVersion,
      grantedScopes,
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async revokeHealthConsent(provider: string, scope: string): Promise<void> {
    await apiClient.delete(`${BASE}/health-data/consents/${provider}/${scope}`);
  },

  async saveHealthObservations(batch: HealthObservationBatchRequest): Promise<{ accepted: number }> {
    const res = await apiClient.post<{ accepted: number }>(`${BASE}/health-data/observations`, batch);
    return res.data;
  },

  async getHealthObservations(from: string, to: string, provider?: string): Promise<HealthObservationDto[]> {
    try {
      const params = new URLSearchParams({ from, to });
      if (provider) params.set('provider', provider);
      const res = await apiClient.get<HealthObservationDto[]>(`${BASE}/health-data/observations?${params.toString()}`);
      return Array.isArray(res.data) ? res.data : [];
    } catch { return []; }
  },

  async deleteHealthObservations(scope: string): Promise<{ deleted: number }> {
    const res = await apiClient.delete<{ deleted: number }>(
      `${BASE}/health-data/observations?scope=${encodeURIComponent(scope)}`,
    );
    return res.data;
  },
};

export default healthGuardService;
