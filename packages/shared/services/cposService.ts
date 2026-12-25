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
  CrmLeadStage,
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

// The CRM lives at /v1/cpos/crm on the server, with its own field names and stages
// (NEW, CONTACTED, QUALIFIED, SITE_VISIT, NEGOTIATION, CLOSED, LOST). Translate here so the screens keep theirs.
// The server has no separate agreement stage: it is part of NEGOTIATION.
const CRM = '/v1/cpos/crm';
const SERVER_TO_STAGE: Record<string, CrmLeadStage> = {
  NEW: 'INQUIRY', CONTACTED: 'INQUIRY', QUALIFIED: 'INQUIRY',
  SITE_VISIT: 'SITE_VISIT', NEGOTIATION: 'NEGOTIATION', CLOSED: 'CLOSED_WON', LOST: 'CLOSED_LOST',
};
const STAGE_TO_SERVER: Partial<Record<CrmLeadStage, string>> = {
  INQUIRY: 'CONTACTED', SITE_VISIT: 'SITE_VISIT', NEGOTIATION: 'NEGOTIATION', AGREEMENT: 'NEGOTIATION', CLOSED_WON: 'CLOSED', CLOSED_LOST: 'LOST',
};
const LAKH = 100000;

export function toLease(raw: any): import('@/types/cpos').LeaseAgreementDto {
  return {
    id: raw?.id,
    unitNumber: String(raw?.unitNumber ?? ''),
    tenantName: String(raw?.tenantName ?? 'Tenant'),
    tenantPhone: String(raw?.tenantPhone ?? ''),
    monthlyRent: Number(raw?.monthlyRent ?? 0),
    depositAmount: Number(raw?.depositAmount ?? 0),
    startDate: raw?.startDate ?? '',
    endDate: raw?.endDate ?? '',
    daysToExpiry: raw?.daysToExpiry == null ? Number.POSITIVE_INFINITY : Number(raw.daysToExpiry),
    renewalStatus: raw?.renewalStatus ?? 'ACTIVE',
    policeVerification: !!raw?.policeVerification,
  };
}

export function toCrmLead(raw: any): CrmLead {
  const lakhs = raw?.budgetLakhs != null ? Number(raw.budgetLakhs) : undefined;
  const rental = String(raw?.leadType ?? '').toUpperCase() === 'RENTAL';
  return {
    id: String(raw?.id ?? ''),
    name: raw?.leadName ?? raw?.name ?? '',
    phone: raw?.phone ?? '',
    email: raw?.email ?? undefined,
    unitNumber: raw?.unitNumber ?? '',
    dealType: rental ? 'RENTAL' : 'SALE',
    stage: SERVER_TO_STAGE[String(raw?.stage ?? 'NEW').toUpperCase()] ?? 'INQUIRY',
    source: (raw?.source ?? 'PORTAL') as CrmLead['source'],
    askingPrice: lakhs != null && !rental ? lakhs * LAKH : undefined,
    monthlyRent: lakhs != null && rental ? lakhs * LAKH : undefined,
    notes: raw?.followUpNote ?? undefined,
    nextFollowUp: raw?.followUpAt ?? undefined,
    createdAt: raw?.createdAt ?? '',
    updatedAt: raw?.updatedAt ?? '',
    assignedTo: raw?.assignedTo ?? undefined,
    tags: Array.isArray(raw?.tags) ? raw.tags : undefined,
    approvalStatus: raw?.approvalStatus ?? undefined,
    approvalReason: raw?.approvalReason ?? undefined,
    approvalComment: raw?.approvalComment ?? undefined,
  };
}

/** Pipeline totals counted from the leads (the server's analytics has a different shape). */
const STAGE_WEIGHT: Record<CrmLeadStage, number> = {
  INQUIRY: 0.2,
  SITE_VISIT: 0.55,
  NEGOTIATION: 0.75,
  AGREEMENT: 0.75,
  CLOSED_WON: 1,
  CLOSED_LOST: 0,
};

export function crmSummary(leads: CrmLead[]): CrmPipelineSummary {
  const count = (st: CrmLeadStage) => leads.filter((l) => l.stage === st).length;
  return {
    totalLeads: leads.length,
    inquiry: count('INQUIRY'),
    siteVisit: count('SITE_VISIT'),
    negotiation: count('NEGOTIATION'),
    agreement: count('AGREEMENT'),
    closedWon: count('CLOSED_WON'),
    closedLost: count('CLOSED_LOST'),
    totalPipelineValue: leads.reduce((sum, l) => sum + (l.askingPrice ?? 0), 0),
    weightedPipelineValue: Math.round(
      leads.reduce((sum, l) => sum + (l.askingPrice ?? 0) * (STAGE_WEIGHT[l.stage] ?? 0), 0),
    ),
  };
}

const crmError = (e: unknown, fallback: string) =>
  new Error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback);

export const cposService = {
  async getMyProperties(): Promise<PropertyUnitDto[]> {
    const res = await api.get<PropertyUnitDto[]>('/cpos/properties/mine');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getNocRequests(): Promise<MoveInOutNocDto[]> {
    const res = await api.get<any>('/cpos/nocs');
    const rows = Array.isArray(res.data) ? res.data : res.data?.content;
    return Array.isArray(rows) ? rows : [];
  },

  async requestNoc(payload: Partial<MoveInOutNocDto>): Promise<MoveInOutNocDto> {
    const res = await api.post<MoveInOutNocDto>('/cpos/nocs', payload);
    return res.data;
  },

  async getFinanceOverview(): Promise<CPOSFinanceDto> {
    const res = await api.get<CPOSFinanceDto>('/cpos/finance');
    return res.data;
  },

  async getDocuments(): Promise<FlatDocumentDto[]> {
    const res = await api.get<any>('/cpos/documents');
    const rows = Array.isArray(res.data) ? res.data : res.data?.content;
    return Array.isArray(rows) ? rows : [];
  },

  async getAIInsights(): Promise<AIPropertyInsightDto[]> {
    const res = await api.get<any>('/cpos/ai-insights');
    const rows = Array.isArray(res.data) ? res.data : res.data?.insights;
    return Array.isArray(rows) ? rows : [];
  },

  async getUnitDirectory(tower?: string): Promise<FloorPlanUnit[]> {
    const res = await api.get<any>('/cpos/units', { params: tower ? { tower } : {} });
    const rows = Array.isArray(res.data) ? res.data : res.data?.content;
    return Array.isArray(rows) ? rows : [];
  },

  async getTowerSummaries(): Promise<TowerSummary[]> {
    const res = await api.get<any>('/cpos/towers/summary');
    const rows = Array.isArray(res.data) ? res.data : res.data?.towers;
    return Array.isArray(rows) ? rows : [];
  },

  async getTenantKycDocuments(): Promise<TenantKycDocument[]> {
    const res = await api.get<any>('/cpos/tenants/kyc');
    const rows = Array.isArray(res.data) ? res.data : res.data?.content;
    return Array.isArray(rows) ? rows : [];
  },

  async getTenantKycSummary(): Promise<TenantKycSummary> {
    const res = await api.get<TenantKycSummary>('/cpos/tenants/kyc/summary');
    return res.data;
  },

  // ── CRM Pipeline ──────────────────────────────────────────────────
  async getCrmLeads(): Promise<CrmLead[]> {
    const res = await api.get<any>(`${CRM}/leads`, { params: { size: 100 } });
    const rows = Array.isArray(res.data) ? res.data : res.data?.content;
    return Array.isArray(rows) ? rows.map(toCrmLead) : [];
  },

  async getCrmPipelineSummary(): Promise<CrmPipelineSummary> {
    return crmSummary(await cposService.getCrmLeads());
  },

  async createCrmLead(data: CreateCrmLeadRequest): Promise<CrmLead> {
    const price = data.dealType === 'RENTAL' ? data.monthlyRent : data.askingPrice;
    try {
      const res = await api.post(`${CRM}/leads`, {
        leadName: data.name,
        phone: data.phone,
        email: data.email,
        source: data.source,
        leadType: data.dealType,
        budgetLakhs: price ? Math.max(1, Math.round(price / LAKH)) : undefined,
      });
      const lead = toCrmLead(res.data);
      // The server keeps no unit or notes on a lead; record them as its first note.
      const note = [data.unitNumber && `Unit ${data.unitNumber}`, data.notes].filter(Boolean).join('. ');
      if (note && lead.id) await api.post(`${CRM}/leads/${lead.id}/activities`, { type: 'NOTE', note }).catch(() => undefined);
      return { ...lead, unitNumber: data.unitNumber, notes: data.notes };
    } catch (e) {
      throw crmError(e, 'Could not add the lead.');
    }
  },

  async updateCrmLeadStage(id: string, stage: string, reason?: string): Promise<CrmLead> {
    const serverStage = STAGE_TO_SERVER[stage as CrmLeadStage];
    if (!serverStage) throw new Error('That stage is not available.');
    try {
      const res = await api.put(`${CRM}/leads/${id}/stage`, { stage: serverStage, reason });
      return toCrmLead(res.data);
    } catch (e) {
      throw crmError(e, 'Could not move the lead.');
    }
  },

  async sendLeadSms(id: string, message: string): Promise<void> {
    await api.post(`${CRM}/leads/${id}/sms`, { message });
  },

  async requestLeadApproval(id: string, reason: string): Promise<CrmLead> {
    const res = await api.post(`${CRM}/leads/${id}/request-approval`, { reason });
    return toCrmLead(res.data);
  },

  async getLeadsAwaitingApproval(): Promise<CrmLead[]> {
    const res = await api.get<any[]>(`${CRM}/leads/pending-approval`);
    return Array.isArray(res.data) ? res.data.map(toCrmLead) : [];
  },

  async approveOrRejectLead(id: string, approved: boolean, comment?: string): Promise<CrmLead> {
    const res = await api.post(`${CRM}/leads/${id}/approve`, { approve: approved, comment });
    return toCrmLead(res.data);
  },

  async logCrmCall(
    id: string,
    outcome: 'CONNECTED' | 'MISSED' | 'BUSY',
    durationMin?: number,
    notes?: string,
  ): Promise<void> {
    await api.post(`${CRM}/leads/${id}/calls`, { outcome, durationMin, notes });
  },

  async getCrmTags(): Promise<import('@/types/cpos').CrmLeadTag[]> {
    const res = await api.get<any[]>(`${CRM}/tags`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async createCrmTag(name: string, color: string): Promise<import('@/types/cpos').CrmLeadTag> {
    const res = await api.post<import('@/types/cpos').CrmLeadTag>(`${CRM}/tags`, { name, color });
    return res.data;
  },

  async deleteCrmTag(tagId: number): Promise<void> {
    await api.delete(`${CRM}/tags/${tagId}`);
  },

  async addTagToLead(leadId: string, tagId: number): Promise<CrmLead> {
    const res = await api.post(`${CRM}/leads/${leadId}/tags/${tagId}`);
    return toCrmLead(res.data);
  },

  async removeTagFromLead(leadId: string, tagId: number): Promise<CrmLead> {
    const res = await api.delete(`${CRM}/leads/${leadId}/tags/${tagId}`);
    return toCrmLead(res.data);
  },

  async getLeadDetail(id: string): Promise<{ lead: CrmLead; activities: Array<{ id: number; activityType: string; note: string; createdBy?: string; createdAt: string }> }> {
    const res = await api.get<any>(`${CRM}/leads/${id}`);
    return {
      lead: toCrmLead(res.data),
      activities: Array.isArray(res.data?.activities) ? res.data.activities : [],
    };
  },

  async addCrmActivity(id: string, type: string, note: string): Promise<void> {
    await api.post(`${CRM}/leads/${id}/activities`, { type, note });
  },

  async scheduleCrmSiteVisit(leadId: string, scheduledAt: string, notes?: string): Promise<void> {
    await api.post(`${CRM}/leads/${leadId}/site-visits`, { scheduledAt, durationMin: 45, notes });
  },

  async getLeadDocuments(leadId: string): Promise<import('@/types/cpos').CrmLeadDocument[]> {
    const res = await api.get<any[]>(`${CRM}/leads/${leadId}/documents`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async uploadLeadDocument(
    leadId: string,
    file: { uri: string; name: string; type?: string },
  ): Promise<import('@/types/cpos').CrmLeadDocument> {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type || 'application/octet-stream',
    } as any);
    const res = await api.post<import('@/types/cpos').CrmLeadDocument>(`${CRM}/leads/${leadId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async deleteLeadDocument(leadId: string, docId: number): Promise<void> {
    await api.delete(`${CRM}/leads/${leadId}/documents/${docId}`);
  },

  async getCrmEmailTemplates(): Promise<import('@/types/cpos').CrmEmailTemplate[]> {
    const res = await api.get<any[]>(`${CRM}/email-templates`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async sendLeadEmail(leadId: string, payload: { to?: string; subject: string; body: string }): Promise<void> {
    await api.post(`${CRM}/leads/${leadId}/send-email`, payload);
  },

  // ── Broker Commissions & Leases ──────────────────────────────────
  async getBrokers(): Promise<import('@/types/cpos').BrokerDto[]> {
    const res = await api.get<any[]>(`${CRM}/brokers`);
    return Array.isArray(res.data)
      ? res.data.map((b: any) => ({ id: b.id, name: b.brokerName ?? b.name ?? '', agency: b.firmName ?? undefined, phone: b.phone, email: b.email, dealsClosed: b.closedLeads }))
      : [];
  },

  async getBrokerCommissions(): Promise<import('@/types/cpos').BrokerCommissionDto[]> {
    const res = await api.get<any[]>(`${CRM}/commissions`);
    return Array.isArray(res.data)
      ? res.data.map((c: any) => ({
          id: c.id, brokerId: c.brokerId, brokerName: c.brokerName ?? '', leadName: c.leadName ?? '', unitNumber: '',
          dealValue: c.budgetLakhs != null ? Number(c.budgetLakhs) * LAKH : 0,
          commissionPercentage: Number(c.commissionRate ?? 0),
          commissionAmount: Number(c.commissionLakhs ?? 0) * LAKH,
          status: (c.status === 'PENDING' ? 'PENDING_REVIEW' : c.status === 'REJECTED' ? 'DISPUTED' : c.status) as any,
          invoiceNumber: c.glVoucherNumber ?? undefined,
          paidDate: c.paidAt ?? undefined,
        }))
      : [];
  },

  /** Current tenants' leases (dates, rent, deposit, police verification) from the tenancy records. */
  async getLeaseAgreements(): Promise<import('@/types/cpos').LeaseAgreementDto[]> {
    const res = await api.get<any[]>('/cpos/leases');
    return Array.isArray(res.data) ? res.data.map(toLease) : [];
  },

  /** Extend a lease by whole months from its current end (or today, if it has ended). */
  async renewLease(tenantId: string | number, months = 11, monthlyRent?: number): Promise<import('@/types/cpos').LeaseAgreementDto> {
    const res = await api.post<any>(`/cpos/leases/${tenantId}/renew`, { months, monthlyRent });
    return toLease(res.data);
  },

  async updateLease(tenantId: string | number, data: { monthlyRent?: number; depositAmount?: number; startDate?: string; endDate?: string }): Promise<import('@/types/cpos').LeaseAgreementDto> {
    const res = await api.put<any>(`/cpos/leases/${tenantId}`, data);
    return toLease(res.data);
  },
};
