import api from './apiClient';
import { CONFIG } from '@/constants/config';

export interface MobileWorkflowRequest {
  module: string;
  route: string;
  action: string;
  message: string;
  conversationId?: number;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: Record<string, unknown>;
}

export interface MobileWorkflowResponse {
  reply: string;
  conversationId: number;
  timestamp: string;
}

export interface MobileWorkflowExecutionResult<T = Record<string, unknown>> {
  status: 'success' | 'fallback';
  workflowId: string;
  executedAt: string;
  data: T;
}

export interface MobileTrustCheckRequest {
  actionKey: string;
  summary: string;
  financialImpactInr?: number;
  broadcastsToCommunity?: boolean;
  mutatesLegalOrKyc?: boolean;
}

export interface MobileTrustCheckDecision {
  requiresHumanApproval: boolean;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  reasons: string[];
}

export interface MobileTicketTriageResult {
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  assignedDepartment: string;
  suggestedAction: string;
  safetyHazard: boolean;
}

export interface MobileReceiptParseResult {
  merchantName: string;
  totalAmount: number;
  taxAmount: number;
  category: string;
}

export interface MobileLeaseEscalationResult {
  escalatedMonthlyRent: number;
  gstAmount: number;
  tdsDeduction: number;
  netPayableByTenant: number;
}

export interface MobileTenantKycResult {
  gstinValid: boolean;
  kycVerdict: 'CLEARED' | 'MANUAL_REVIEW';
  riskRating: 'LOW_RISK' | 'MEDIUM_RISK';
  summary: string;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function resolveWebhookBase(): string {
  const configured = CONFIG.N8N_AI_WEBHOOK_URL.trim();
  if (!configured) return '';
  return configured.replace(/\/+$/, '').replace(/\/[^/]+$/, '');
}

export function evaluateMobileTrustCheck(req: MobileTrustCheckRequest): MobileTrustCheckDecision {
  const reasons: string[] = [];
  if ((req.financialImpactInr ?? 0) >= 25_000) {
    reasons.push(`Financial impact ₹${req.financialImpactInr!.toLocaleString()} exceeds ₹25,000 auto-execute limit.`);
  }
  if (req.broadcastsToCommunity) {
    reasons.push('Broadcasts notice or emergency dispatch across the community.');
  }
  if (req.mutatesLegalOrKyc) {
    reasons.push('Affects tenant KYC, compliance, or contractual lease status.');
  }
  const riskLevel: MobileTrustCheckDecision['riskLevel'] =
    reasons.length >= 2 || (req.financialImpactInr ?? 0) >= 100_000
      ? 'HIGH'
      : reasons.length === 1
        ? 'MEDIUM'
        : 'LOW';
  return {
    requiresHumanApproval: reasons.length > 0,
    riskLevel,
    reasons: reasons.length > 0 ? reasons : ['Low-impact operational suggestion.'],
  };
}

export const n8nWorkflowService = {
  isConfigured(): boolean {
    return Boolean(CONFIG.N8N_AI_WEBHOOK_URL.trim());
  },

  evaluateTrustCheck: evaluateMobileTrustCheck,

  async invokeAssistant(request: MobileWorkflowRequest): Promise<MobileWorkflowResponse> {
    const webhookUrl = CONFIG.N8N_AI_WEBHOOK_URL.trim();
    if (!webhookUrl) throw new Error('N8N AI webhook URL is not configured.');

    const response = await api.post<MobileWorkflowResponse>(webhookUrl, request, { timeout: 45_000 });
    if (!response.data || typeof response.data.reply !== 'string' || !response.data.reply.trim()) {
      throw new Error('n8n workflow returned an invalid assistant response.');
    }
    return response.data;
  },

  async triggerWorkflow<TReq extends object, TRes = Record<string, unknown>>(
    workflowSlug: string,
    payload: TReq,
    fallbackBuilder: (input: TReq) => TRes,
  ): Promise<MobileWorkflowExecutionResult<TRes>> {
    const cleanSlug = workflowSlug.replace(/^\/+/, '');
    const base = resolveWebhookBase();
    if (base) {
      try {
        const res = await api.post<{ data?: TRes } & TRes>(`${base}/${cleanSlug}`, payload, { timeout: 10_000 });
        if (res.data) {
          return {
            status: 'success',
            workflowId: cleanSlug,
            executedAt: new Date().toISOString(),
            data: (res.data.data ?? res.data) as TRes,
          };
        }
      } catch {
        // Fall through to resilient offline fallback
      }
    }
    return {
      status: 'fallback',
      workflowId: cleanSlug,
      executedAt: new Date().toISOString(),
      data: fallbackBuilder(payload),
    };
  },

  triageTicket(input: { title: string; description: string; category?: string; priority?: string }) {
    return this.triggerWorkflow<typeof input, MobileTicketTriageResult>('ticket-triage', input, (req) => {
      const text = `${req.title} ${req.description}`.toLowerCase();
      const safetyHazard = /\b(fire|smoke|gas|spark|shock|flood|trapped|elevator|seepage)\b/.test(text);
      return {
        urgency: safetyHazard || req.priority === 'HIGH' ? 'HIGH' : 'MEDIUM',
        assignedDepartment: req.category || (safetyHazard ? 'EMERGENCY_OPS' : 'FACILITY_MAINTENANCE'),
        suggestedAction: safetyHazard
          ? 'Dispatch on-duty technician immediately and alert security supervisor.'
          : 'Assign to next available technician slot.',
        safetyHazard,
      };
    });
  },

  parseReceipt(input: { rawText: string }) {
    return this.triggerWorkflow<typeof input, MobileReceiptParseResult>('receipt-parse', input, (req) => {
      const amountMatch = req.rawText.match(/(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
      const totalAmount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;
      const firstLine = req.rawText.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || 'Community Vendor';
      return {
        merchantName: firstLine.slice(0, 60),
        totalAmount,
        taxAmount: Math.round(totalAmount * 0.18 * 100) / 100,
        category: /electric|wire|bulb/i.test(req.rawText) ? 'ELECTRICAL' : 'MAINTENANCE',
      };
    });
  },

  screenCommercialTenantKyc(input: { tenantName: string; gstin: string }) {
    return this.triggerWorkflow<typeof input, MobileTenantKycResult>(
      'cpos-tenant-kyc-compliance-screener',
      input,
      (req) => {
        const normalized = req.gstin.trim().toUpperCase();
        const gstinValid = GSTIN_REGEX.test(normalized);
        return {
          gstinValid,
          kycVerdict: gstinValid ? 'CLEARED' : 'MANUAL_REVIEW',
          riskRating: gstinValid ? 'LOW_RISK' : 'MEDIUM_RISK',
          summary: gstinValid
            ? `${req.tenantName} passed GSTIN validation (${normalized}).`
            : `${req.tenantName} needs manual GSTIN review.`,
        };
      },
    );
  },

  calculateLeaseEscalation(input: { currentMonthlyRent: number; escalationPercentage: number }) {
    return this.triggerWorkflow<typeof input, MobileLeaseEscalationResult>(
      'cpos-lease-rent-escalation-calculator',
      input,
      (req) => {
        const escalatedMonthlyRent = Math.round(req.currentMonthlyRent * (1 + req.escalationPercentage / 100));
        const gstAmount = Math.round(escalatedMonthlyRent * 0.18);
        const tdsDeduction = Math.round(escalatedMonthlyRent * 0.1);
        return {
          escalatedMonthlyRent,
          gstAmount,
          tdsDeduction,
          netPayableByTenant: escalatedMonthlyRent + gstAmount - tdsDeduction,
        };
      },
    );
  },

  triageSosIncident(input: { emergencyType: string; location: string }) {
    return this.triggerWorkflow('safety-emergency-sos-and-incident-dispatcher', input, (req) => ({
      priority: 'CRITICAL',
      dispatchSummary: `Dispatch QRT and gate marshal immediately to ${req.location} for ${req.emergencyType}.`,
      trustCheck: evaluateMobileTrustCheck({
        actionKey: 'mobile-sos-dispatch',
        summary: `SOS ${req.emergencyType} at ${req.location}`,
        broadcastsToCommunity: true,
      }),
    }));
  },
};
