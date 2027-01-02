const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock('../../services/apiClient', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

jest.mock('@/constants/config', () => ({
  __esModule: true,
  CONFIG: {
    NOD_BRIDGE_URL: 'https://nod.mana.local',
    NOD_PUBLIC_URL: 'https://nod.mana.local/ui',
    N8N_AI_WEBHOOK_URL: '',
  },
}));

import { CONFIG } from '@/constants/config';
const mutableConfig = CONFIG as unknown as {
  NOD_BRIDGE_URL: string;
  NOD_PUBLIC_URL: string;
};

import {
  MOBILE_MODULE_CATALOG,
  listMobileModulesForApp,
  nodService,
  resolveMobileModuleContext,
  type MobileNodAppId,
} from '../../services/nodService';

const ALL_APP_IDS: MobileNodAppId[] = [
  'community',
  'gate',
  'partner',
  'field',
  'sports',
  'education',
  'healthpro',
  'manage',
  'workforce',
  'platform',
];

describe('nodService & MOBILE_MODULE_CATALOG', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mutableConfig.NOD_BRIDGE_URL = 'https://nod.mana.local/';
    mutableConfig.NOD_PUBLIC_URL = 'https://nod.mana.local/ui/';
  });

  it('registers complete Nod profiles and ordered module lists for all 10 apps', () => {
    for (const appId of ALL_APP_IDS) {
      const profile = nodService.getProfile(appId);
      expect(profile.id).toBe(appId);
      expect(profile.skill.length).toBeGreaterThan(0);
      expect(profile.defaultWorkflow.length).toBeGreaterThan(0);
      expect(profile.guardrails.length).toBeGreaterThan(0);

      const modules = listMobileModulesForApp(appId);
      expect(modules.length).toBe(Object.keys(MOBILE_MODULE_CATALOG).length);
      expect(new Set(modules.map((m) => m.moduleKey)).size).toBe(modules.length);
    }
  });

  it('covers all 120 module keys cleanly in MOBILE_MODULE_CATALOG with prefix/fallback resolution', () => {
    const keys = Object.keys(MOBILE_MODULE_CATALOG).sort();
    expect(keys).toHaveLength(120);
    for (const moduleKey of keys) {
      const resolved = resolveMobileModuleContext('manage', `/${moduleKey}/subview`);
      expect(resolved.moduleKey).toBe(moduleKey);
      expect(resolved.workflowSlug.length).toBeGreaterThan(0);
    }
    expect(resolveMobileModuleContext('manage', 'CPOS/leases').moduleKey).toBe('cpos');
    expect(resolveMobileModuleContext('gate', 'unknown-route').moduleKey).toBe('guard');
  });

  it('reports honest offline state when unconfigured or network fails', async () => {
    mutableConfig.NOD_BRIDGE_URL = '';
    expect(nodService.isConfigured()).toBe(false);

    const unconfigured = await nodService.getStatus();
    expect(unconfigured.bridgeOnline).toBe(false);
    expect(unconfigured.n8nReachable).toBe(false);
    expect(unconfigured.workflowsCount).toBe(0);
    expect(mockGet).not.toHaveBeenCalled();

    mutableConfig.NOD_BRIDGE_URL = 'https://nod.mana.local';
    expect(nodService.isConfigured()).toBe(true);
    mockGet.mockRejectedValueOnce(new Error('timeout'));
    const failed = await nodService.getStatus();
    expect(failed.bridgeOnline).toBe(false);

    mockGet.mockResolvedValueOnce({
      data: {
        bridgeOnline: true,
        nodPublicUrl: 'https://nod.mana.local/ui',
        nodReachable: true,
        n8nReachable: true,
        workflowsCount: 178,
        pendingApprovalsCount: 2,
      },
    });
    const online = await nodService.getStatus();
    expect(online.bridgeOnline).toBe(true);
    expect(online.workflowsCount).toBe(178);
    expect(mockGet).toHaveBeenCalledWith('https://nod.mana.local/api/nod/status', { timeout: 4000 });
  });

  it('lists and resolves Trust Check approvals over the Nod bridge', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        approvals: [
          {
            id: 'apr-1',
            status: 'pending',
            actionKey: 'notice-statutory-formatter',
            summary: 'Send water shutoff notice',
            riskLevel: 'HIGH',
            reasons: ['Broadcasts to community'],
            workflowSlug: 'notice-statutory-formatter',
            createdAt: '2027-01-01T00:00:00.000Z',
          },
        ],
      },
    });

    const list = await nodService.listApprovals('manage', 'pending');
    expect(list).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledWith(
      'https://nod.mana.local/api/nod/approvals?surface=mobile&status=pending&appId=manage',
      { timeout: 8000 },
    );

    mockPost.mockResolvedValueOnce({ data: { resolved: true } });
    const resolved = await nodService.resolveApproval('apr-1', true, 'secretary@oakridge.local', 'Verified');
    expect(resolved.resolved).toBe(true);
    expect(mockPost).toHaveBeenCalledWith(
      'https://nod.mana.local/api/nod/approvals/apr-1/resolve',
      { approved: true, reviewer: 'secretary@oakridge.local', note: 'Verified' },
      { timeout: 12000 },
    );
  });

  it('dispatches tasks with module context, Trust Check defaults, HTTP 202 support, and offline fallback', async () => {
    mutableConfig.NOD_BRIDGE_URL = '';
    const offline = await nodService.dispatchTask({
      appId: 'manage',
      moduleKey: 'notices',
      prompt: 'Broadcast maintenance shutoff',
    });
    expect(offline.status).toBe('unavailable');
    expect(offline.workflowId).toBe('notice-statutory-formatter');
    expect(offline.trustCheck?.requiresHumanApproval).toBe(true);
    expect(offline.trustCheck?.riskLevel).toBe('MEDIUM');

    mutableConfig.NOD_BRIDGE_URL = 'https://nod.mana.local';
    mockPost.mockResolvedValueOnce({
      data: {
        status: 'approval_required',
        workflowId: 'cpos-tenant-kyc-compliance-screener',
        approval: {
          id: 'apr-cpos-1',
          status: 'pending',
          actionKey: 'cpos-tenant-kyc-compliance-screener',
          summary: 'Approve tenant KYC',
          riskLevel: 'HIGH',
          reasons: ['Mutates legal/KYC'],
          workflowSlug: 'cpos-tenant-kyc-compliance-screener',
          createdAt: '2027-01-01T00:00:00.000Z',
        },
      },
    });

    const pendingRes = await nodService.dispatchTask({
      appId: 'manage',
      moduleKey: 'cpos',
      prompt: 'Run tenant KYC screening',
    });
    expect(pendingRes.status).toBe('approval_required');
    expect(mockPost).toHaveBeenCalledWith(
      'https://nod.mana.local/api/nod/tasks',
      expect.objectContaining({
        surface: 'mobile',
        appId: 'manage',
        moduleKey: 'cpos',
        workflowSlug: 'cpos-tenant-kyc-compliance-screener',
        trustCheck: { mutatesLegalOrKyc: true },
      }),
      expect.objectContaining({
        headers: { 'X-Mana-Mobile-App': 'manage' },
      }),
    );

    const cfg = mockPost.mock.calls[0][2] as { validateStatus: (s: number) => boolean };
    expect(cfg.validateStatus(200)).toBe(true);
    expect(cfg.validateStatus(202)).toBe(true);
    expect(cfg.validateStatus(500)).toBe(false);

    mockPost.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const downed = await nodService.dispatchTask({
      appId: 'gate',
      moduleKey: 'visitors',
      prompt: 'Verify visitor pass',
    });
    expect(downed.status).toBe('unavailable');
    expect(downed.message).toContain('ECONNREFUSED');
  });
});
