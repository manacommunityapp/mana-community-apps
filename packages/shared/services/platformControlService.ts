import { apiClient } from '@/services/apiClient';

export type OpsHealthStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

export interface PlatformServiceHealth {
  id: string;
  name: string;
  status: OpsHealthStatus;
  port: number;
  latencyMs: number;
  details: string;
}

export interface PlatformIncident {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  sourceService: string;
  acknowledged: boolean;
}

export interface PlatformOpsOverview {
  generatedAt: string;
  overallStatus: OpsHealthStatus;
  uptimeSeconds: number;
  activeWebsockets: number;
  failedRequestsTotal: number;
  clusterMetrics: {
    cpuLoadPercent: number;
    jvmPercent: number;
    totalRequestsTracked: number;
    overallErrorRate: number;
    p95LatencyMs?: number | null;
  };
  services: PlatformServiceHealth[];
  activeIncidents: PlatformIncident[];
  telemetryNotes?: string[];
}

export interface PlatformAlertItem {
  id: number;
  alertType: string;
  severity: string;
  title: string;
  description: string;
  createdAt: string;
}

export interface PlatformTenantHealth {
  communityId: number;
  communityName: string;
  status: string;
  residentCount: number;
  openIssues: number;
  lastActiveAt: string | null;
}

export interface PlatformSnapshot {
  capturedAt: string;
  apiHealth: { overallStatus: string; p95LatencyMs: number; errorRatePct: number };
  jobStats: { failedLast24h: number; pendingOutbox: number; failedOutbox: number };
  dbPool: { activeConnections: number; maxPoolSize: number; waitingThreads: number };
  openAlerts: PlatformAlertItem[];
  tenantHealth: PlatformTenantHealth[];
}

export interface ChangeRequestItem {
  id: number;
  request_type: string;
  target_key: string;
  summary: string;
  status: string;
  requested_by: string;
  requested_at?: string | null;
  reviewed_by?: string | null;
}

export interface JobExecutionItem {
  id: number;
  job_name: string;
  status: string;
  duration_ms?: number | null;
  idempotent?: boolean | null;
  error_message?: string | null;
  started_at?: string | null;
}

export interface WebhookInboxItem {
  id: number;
  provider?: string | null;
  eventType?: string | null;
  status?: string | null;
  lastError?: string | null;
  receivedAt?: string | null;
}

export interface ListEnvelope<T> {
  available: boolean;
  message: string;
  items: T[];
}

function unwrap<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload && (payload as { data?: unknown }).data !== undefined) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export const platformControlService = {
  async getOverview(): Promise<PlatformOpsOverview> {
    const res = await apiClient.get('/api/admin/ops/overview');
    return unwrap<PlatformOpsOverview>(res.data);
  },

  async getSnapshot(): Promise<PlatformSnapshot> {
    const res = await apiClient.get('/api/platform/ops/snapshot');
    return unwrap<PlatformSnapshot>(res.data);
  },

  async acknowledgeIncident(id: string): Promise<void> {
    await apiClient.post(`/api/admin/ops/incidents/${encodeURIComponent(id)}/acknowledge`);
  },

  async resolveAlert(id: number): Promise<void> {
    await apiClient.post(`/api/platform/ops/alerts/${id}/resolve`);
  },

  async listChangeRequests(): Promise<ListEnvelope<ChangeRequestItem>> {
    const res = await apiClient.get('/api/v1/platform/governance/change-requests');
    return unwrap<ListEnvelope<ChangeRequestItem>>(res.data);
  },

  async reviewChangeRequest(id: number, decision: 'APPROVED' | 'REJECTED', reviewNote?: string): Promise<void> {
    await apiClient.post(`/api/v1/platform/governance/change-requests/${id}/review`, { decision, reviewNote });
  },

  async listJobs(): Promise<ListEnvelope<JobExecutionItem>> {
    const res = await apiClient.get('/api/v1/platform/governance/jobs');
    return unwrap<ListEnvelope<JobExecutionItem>>(res.data);
  },

  async retryJob(id: number): Promise<{ succeeded: boolean }> {
    const res = await apiClient.post(`/api/v1/platform/governance/jobs/${id}/retry`);
    return unwrap<{ succeeded: boolean }>(res.data);
  },

  async listFailedWebhooks(): Promise<WebhookInboxItem[]> {
    const res = await apiClient.get('/api/v1/integrations/webhooks/inbox', { params: { status: 'FAILED' } });
    return unwrap<WebhookInboxItem[]>(res.data);
  },

  async replayWebhook(id: number): Promise<{ replayed: boolean }> {
    const res = await apiClient.post(`/api/v1/integrations/webhooks/inbox/${id}/replay`);
    return unwrap<{ replayed: boolean }>(res.data);
  },

  async listTenants(): Promise<PlatformTenantHealth[]> {
    const res = await apiClient.get('/api/platform/ops/tenants');
    return unwrap<PlatformTenantHealth[]>(res.data);
  },
};

export function formatMs(ms?: number | null): string {
  if (ms === null || ms === undefined || ms < 0) return 'Unavailable';
  return `${Math.round(ms)} ms`;
}

export function statusColor(status?: string | null): { bg: string; fg: string } {
  const s = (status ?? 'UNKNOWN').toUpperCase();
  if (s === 'UP' || s === 'HEALTHY' || s === 'ACTIVE' || s === 'SUCCESS' || s === 'APPROVED') {
    return { bg: '#E3FFF4', fg: '#006247' };
  }
  if (s === 'DEGRADED' || s === 'WARNING' || s === 'PENDING') {
    return { bg: '#FFDDB8', fg: '#855300' };
  }
  if (s === 'DOWN' || s === 'CRITICAL' || s === 'FAILED' || s === 'REJECTED' || s === 'INACTIVE') {
    return { bg: '#FFDAD6', fg: '#BA1A1A' };
  }
  return { bg: '#EEF2FF', fg: '#434655' };
}
