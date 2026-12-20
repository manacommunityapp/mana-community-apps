import api from './apiClient';
import type {
  PropertyUnitDto,
  MoveInOutNocDto,
  FlatDocumentDto,
  AIPropertyInsightDto,
  FloorPlanUnit,
  TowerSummary,
  TenantKycDocument,
  TenantKycSummary,
  CrmLead,
  CrmPipelineSummary,
  CreateCrmLeadRequest,
} from '@/types/cpos';

export interface CPOSFinanceDto {
  totalRentalYield: string;
  monthlyRevenue: number;
  maintenanceDues: number;
  netCashflow: number;
  taxDeductions: number;
}

export interface CPOSOccupancyDto {
  occupiedUnits: number;
  vacantUnits: number;
  activeLeases: number;
  pendingNocs: number;
}

export const cposService = {
  // ── Ownership Controller: /cpos/ownership or /cpos/properties/mine
  async getMyProperties(): Promise<PropertyUnitDto[]> {
    try {
      const res = await api.get<PropertyUnitDto[]>('/api/v1/cpos/ownership');
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<PropertyUnitDto[]>('/cpos/properties/mine');
    return Array.isArray(res.data) ? res.data : [];
  },

  // ── Occupancy Controller: /cpos/occupancy or /cpos/nocs
  async getNocRequests(): Promise<MoveInOutNocDto[]> {
    try {
      const res = await api.get<MoveInOutNocDto[]>('/api/v1/cpos/occupancy/nocs');
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<MoveInOutNocDto[]>('/cpos/nocs');
    return Array.isArray(res.data) ? res.data : [];
  },

  async requestNoc(payload: Partial<MoveInOutNocDto>): Promise<MoveInOutNocDto> {
    const res = await api.post<MoveInOutNocDto>('/cpos/nocs', payload);
    return res.data;
  },

  // ── Finance Controller: /cpos/finance or /api/v1/cpos/finance
  async getFinanceOverview(): Promise<CPOSFinanceDto> {
    try {
      const res = await api.get<CPOSFinanceDto>('/api/v1/cpos/finance');
      if (res.data) return res.data;
    } catch {}

    const res = await api.get<CPOSFinanceDto>('/cpos/finance');
    return res.data;
  },

  // ── Document Vault
  async getDocuments(): Promise<FlatDocumentDto[]> {
    const res = await api.get<FlatDocumentDto[]>('/cpos/documents');
    return Array.isArray(res.data) ? res.data : [];
  },

  // ── AI Platform Controller: /cpos/ai-insights or /api/v1/cpos/ai-platform
  async getAIInsights(): Promise<AIPropertyInsightDto[]> {
    try {
      const res = await api.get<AIPropertyInsightDto[]>('/api/v1/cpos/ai-platform');
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<AIPropertyInsightDto[]>('/cpos/ai-insights');
    return Array.isArray(res.data) ? res.data : [];
  },

  // ── Unit Directory & Floor Plan ───────────────────────────────────
  async getUnitDirectory(tower?: string): Promise<FloorPlanUnit[]> {
    try {
      const res = await api.get<FloorPlanUnit[]>('/cpos/units', {
        params: tower ? { tower } : {},
      });
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<FloorPlanUnit[]>('/api/v1/cpos/properties/directory', {
      params: tower ? { tower } : {},
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getTowerSummaries(): Promise<TowerSummary[]> {
    const res = await api.get<TowerSummary[]>('/cpos/towers/summary');
    return Array.isArray(res.data) ? res.data : [];
  },

  // ── Tenant KYC Vault ──────────────────────────────────────────────
  async getTenantKycDocuments(): Promise<TenantKycDocument[]> {
    try {
      const res = await api.get<TenantKycDocument[]>('/cpos/tenants/kyc');
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<TenantKycDocument[]>('/api/v1/cpos/occupancy/kyc');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getTenantKycSummary(): Promise<TenantKycSummary> {
    const res = await api.get<TenantKycSummary>('/cpos/tenants/kyc/summary');
    return res.data;
  },

  // ── CRM Pipeline ──────────────────────────────────────────────────
  async getCrmLeads(): Promise<CrmLead[]> {
    try {
      const res = await api.get<CrmLead[]>('/cpos/crm/leads');
      if (Array.isArray(res.data)) return res.data;
    } catch {}

    const res = await api.get<CrmLead[]>('/api/v1/cpos/crm/pipeline');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getCrmPipelineSummary(): Promise<CrmPipelineSummary> {
    const res = await api.get<CrmPipelineSummary>('/cpos/crm/summary');
    return res.data;
  },

  async createCrmLead(data: CreateCrmLeadRequest): Promise<CrmLead> {
    try {
      const res = await api.post<CrmLead>('/cpos/crm/leads', data);
      return res.data;
    } catch {
      const res = await api.post<CrmLead>('/api/v1/cpos/crm/pipeline', data);
      return res.data;
    }
  },

  async updateCrmLeadStage(id: string, stage: string): Promise<CrmLead> {
    try {
      const res = await api.put<CrmLead>(`/cpos/crm/leads/${id}/stage`, null, {
        params: { stage },
      });
      return res.data;
    } catch {
      const res = await api.put<CrmLead>(`/api/v1/cpos/crm/pipeline/${id}/stage`, null, {
        params: { stage },
      });
      return res.data;
    }
  },

  async sendLeadSms(id: string, message: string): Promise<void> {
    await api.post(`/v1/cpos/crm/leads/${id}/sms`, { message });
  },

  async requestLeadApproval(id: string, reason: string): Promise<CrmLead> {
    const res = await api.post<CrmLead>(`/v1/cpos/crm/leads/${id}/request-approval`, { reason });
    return res.data;
  },

  async getLeadsAwaitingApproval(): Promise<CrmLead[]> {
    const res = await api.get<CrmLead[]>('/v1/cpos/crm/leads/pending-approval');
    return res.data;
  },

  async approveOrRejectLead(id: string, approved: boolean, comment?: string): Promise<CrmLead> {
    const res = await api.post<CrmLead>(`/v1/cpos/crm/leads/${id}/approve`, { approved, comment });
    return res.data;
  },

  // ── Broker Commissions & Leases ──────────────────────────────────
  async getBrokers(): Promise<import('@/types/cpos').BrokerDto[]> {
    const res = await api.get<import('@/types/cpos').BrokerDto[]>('/cpos/crm/brokers');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getBrokerCommissions(): Promise<import('@/types/cpos').BrokerCommissionDto[]> {
    const res = await api.get<import('@/types/cpos').BrokerCommissionDto[]>('/cpos/crm/commissions');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLeaseAgreements(): Promise<import('@/types/cpos').LeaseAgreementDto[]> {
    const res = await api.get<import('@/types/cpos').LeaseAgreementDto[]>('/cpos/rental/leases');
    return Array.isArray(res.data) ? res.data : [];
  },
};

