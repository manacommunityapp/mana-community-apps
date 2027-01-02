import api from './apiClient';
import { CONFIG } from '@/constants/config';
import {
  evaluateMobileTrustCheck,
  type MobileTrustCheckDecision,
  type MobileTrustCheckRequest,
} from './n8nWorkflowService';
import {
  MOBILE_MODULE_CATALOG,
  listMobileModulesForApp,
  resolveMobileModuleContext,
  type MobileNodModuleSpec,
} from './nodModules';

export {
  MOBILE_MODULE_CATALOG,
  listMobileModulesForApp,
  resolveMobileModuleContext,
  type MobileNodModuleSpec,
};

export type MobileNodAppId =
  | 'community'
  | 'gate'
  | 'partner'
  | 'field'
  | 'sports'
  | 'education'
  | 'healthpro'
  | 'manage'
  | 'workforce'
  | 'platform';

export interface MobileNodAppProfile {
  id: MobileNodAppId;
  name: string;
  skill: string;
  defaultWorkflow: string;
  guardrails: readonly string[];
}

export const MOBILE_NOD_PROFILES: Record<MobileNodAppId, MobileNodAppProfile> = {
  community: {
    id: 'community',
    name: 'Mana Community',
    skill: 'mana-resident-lifestyle',
    defaultWorkflow: 'mobile-ai-assistant',
    guardrails: ['Never expose other households’ private records.', 'Emergency SOS bypasses AI and calls local services first.'],
  },
  gate: {
    id: 'gate',
    name: 'Mana Gate',
    skill: 'mana-gate-operations',
    defaultWorkflow: 'safety-visitor-screening-auditor',
    guardrails: ['Advisory only — never auto-unlock physical gates or delay emergency access.'],
  },
  partner: {
    id: 'partner',
    name: 'Mana Partner',
    skill: 'mana-commerce-vendor',
    defaultWorkflow: 'marketplace-listing-screener',
    guardrails: ['Require merchant approval before refunds, price changes, or payout actions.'],
  },
  field: {
    id: 'field',
    name: 'Mana Field',
    skill: 'mana-commerce-vendor',
    defaultWorkflow: 'mobile-ai-assistant',
    guardrails: ['Never alter active trip/delivery safety confirmations automatically.'],
  },
  sports: {
    id: 'sports',
    name: 'Mana Sports',
    skill: 'mana-sports-academy',
    defaultWorkflow: 'sports-fixture-scheduler',
    guardrails: ['Referee sign-off required for score overrides or dispute rulings.'],
  },
  education: {
    id: 'education',
    name: 'Mana Education',
    skill: 'mana-sports-academy',
    defaultWorkflow: 'mobile-ai-assistant',
    guardrails: ['Child privacy and school-bus notifications require verified guardians.'],
  },
  healthpro: {
    id: 'healthpro',
    name: 'Mana Health Pro',
    skill: 'mana-healthcare-safety',
    defaultWorkflow: 'health-provider-operations',
    guardrails: ['Non-diagnostic, de-identified assistance only; never delay emergency response.'],
  },
  manage: {
    id: 'manage',
    name: 'Mana Manage',
    skill: 'mana-community-admin',
    defaultWorkflow: 'cpos-tenant-kyc-compliance-screener',
    guardrails: ['Require Trust Check approval for broadcasts, KYC changes, or financial actions >= INR 25,000.'],
  },
  workforce: {
    id: 'workforce',
    name: 'Mana Workforce',
    skill: 'mana-workforce-hrm',
    defaultWorkflow: 'worker-schedule',
    guardrails: ['Payroll adjustments and leave approvals require manager confirmation.'],
  },
  platform: {
    id: 'platform',
    name: 'Mana Control',
    skill: 'mana-community-admin',
    defaultWorkflow: 'admin-platform-ops-analyzer',
    guardrails: ['SUPER_ADMIN explicit approval required for platform changes and incident mitigations.'],
  },
};

export interface MobileNodStatus {
  bridgeOnline: boolean;
  nodPublicUrl: string;
  nodReachable: boolean;
  n8nReachable: boolean;
  workflowsCount: number;
  pendingApprovalsCount: number;
}

export interface MobileNodApproval {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  actionKey: string;
  summary: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  reasons: string[];
  workflowSlug: string | null;
  createdAt: string;
}

export interface MobileNodTaskRequest {
  appId: MobileNodAppId;
  moduleKey?: string;
  workflowSlug?: string;
  prompt: string;
  payload?: Record<string, unknown>;
  approved?: boolean;
  trustCheck?: Partial<MobileTrustCheckRequest> & {
    isClinicalOrEmergency?: boolean;
    isDestructive?: boolean;
  };
}

export interface MobileNodTaskResult {
  status: 'success' | 'approval_required' | 'unavailable' | 'error';
  workflowId: string;
  message?: string;
  trustCheck?: MobileTrustCheckDecision;
  approval?: MobileNodApproval;
  data?: Record<string, unknown>;
}

function bridgeBase(): string {
  return (CONFIG.NOD_BRIDGE_URL || '').trim().replace(/\/+$/, '');
}

function nodPublicUrl(): string {
  return (CONFIG.NOD_PUBLIC_URL || '').trim().replace(/\/+$/, '');
}

export const nodService = {
  isConfigured(): boolean {
    return Boolean(bridgeBase());
  },

  getProfile(appId: MobileNodAppId): MobileNodAppProfile {
    return MOBILE_NOD_PROFILES[appId];
  },

  listModules(appId: MobileNodAppId): MobileNodModuleSpec[] {
    return listMobileModulesForApp(appId);
  },

  resolveModule(appId: MobileNodAppId, moduleKey?: string | null): MobileNodModuleSpec {
    return resolveMobileModuleContext(appId, moduleKey);
  },

  evaluateTrustCheck: evaluateMobileTrustCheck,

  async getStatus(): Promise<MobileNodStatus> {
    const base = bridgeBase();
    if (!base) {
      return {
        bridgeOnline: false,
        nodPublicUrl: nodPublicUrl(),
        nodReachable: false,
        n8nReachable: false,
        workflowsCount: 0,
        pendingApprovalsCount: 0,
      };
    }
    try {
      const res = await api.get<MobileNodStatus>(`${base}/api/nod/status`, { timeout: 4000 });
      return res.data;
    } catch {
      return {
        bridgeOnline: false,
        nodPublicUrl: nodPublicUrl(),
        nodReachable: false,
        n8nReachable: false,
        workflowsCount: 0,
        pendingApprovalsCount: 0,
      };
    }
  },

  async listApprovals(appId?: MobileNodAppId, status: MobileNodApproval['status'] = 'pending'): Promise<MobileNodApproval[]> {
    const base = bridgeBase();
    if (!base) return [];
    const params = new URLSearchParams({ surface: 'mobile', status });
    if (appId) params.set('appId', appId);
    const res = await api.get<{ approvals?: MobileNodApproval[] }>(`${base}/api/nod/approvals?${params.toString()}`, {
      timeout: 8000,
    });
    return Array.isArray(res.data?.approvals) ? res.data.approvals : [];
  },

  async resolveApproval(
    approvalId: string,
    approved: boolean,
    reviewer?: string,
    note?: string,
  ): Promise<{ resolved: boolean; approval?: MobileNodApproval; execution?: MobileNodTaskResult }> {
    const base = bridgeBase();
    if (!base) {
      throw new Error('EXPO_PUBLIC_NOD_BRIDGE_URL is not configured.');
    }
    const res = await api.post<{ resolved: boolean; approval?: MobileNodApproval; execution?: MobileNodTaskResult }>(
      `${base}/api/nod/approvals/${encodeURIComponent(approvalId)}/resolve`,
      { approved, reviewer, note },
      { timeout: 12_000 },
    );
    return res.data;
  },

  async dispatchTask(req: MobileNodTaskRequest): Promise<MobileNodTaskResult> {
    const profile = MOBILE_NOD_PROFILES[req.appId];
    const moduleSpec = req.moduleKey ? resolveMobileModuleContext(req.appId, req.moduleKey) : undefined;
    const workflowSlug = req.workflowSlug || moduleSpec?.workflowSlug || profile.defaultWorkflow;
    const mergedTrustCheck = {
      ...moduleSpec?.trustCheckDefaults,
      ...req.trustCheck,
    };
    const base = bridgeBase();
    if (!base) {
      return {
        status: 'unavailable',
        workflowId: workflowSlug,
        message: 'Nod MCP bridge URL is not configured (set EXPO_PUBLIC_NOD_BRIDGE_URL). No action was executed.',
        trustCheck: evaluateMobileTrustCheck({
          actionKey: mergedTrustCheck.actionKey || workflowSlug,
          summary: mergedTrustCheck.summary || req.prompt,
          financialImpactInr: mergedTrustCheck.financialImpactInr,
          broadcastsToCommunity: mergedTrustCheck.broadcastsToCommunity,
          mutatesLegalOrKyc: mergedTrustCheck.mutatesLegalOrKyc,
        }),
      };
    }

    try {
      const res = await api.post<MobileNodTaskResult>(
        `${base}/api/nod/tasks`,
        {
          surface: 'mobile',
          appId: req.appId,
          moduleKey: moduleSpec?.moduleKey ?? req.moduleKey,
          workflowSlug,
          prompt: req.prompt,
          payload: req.payload,
          approved: Boolean(req.approved),
          trustCheck: Object.keys(mergedTrustCheck).length > 0 ? mergedTrustCheck : req.trustCheck,
        },
        {
          timeout: 12_000,
          headers: { 'X-Mana-Mobile-App': req.appId },
          validateStatus: (status) => (status >= 200 && status < 300) || status === 202,
        },
      );
      return res.data;
    } catch (err: any) {
      return {
        status: 'unavailable',
        workflowId: workflowSlug,
        message: `Nod MCP bridge unreachable (${err?.message || 'offline'}). No automated action was executed.`,
      };
    }
  },
};
