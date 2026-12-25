jest.mock('../../services/apiClient', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

import { evaluateMobileTrustCheck, n8nWorkflowService } from '../../services/n8nWorkflowService';

describe('n8nWorkflowService (mobile domain workflows & Trust Check)', () => {
  it('runs resilient offline fallback for helpdesk triage, receipt OCR, KYC, lease escalation, and SOS', async () => {
    const triage = await n8nWorkflowService.triageTicket({
      title: 'Lift stopped in Tower A',
      description: 'Elevator stuck with resident inside',
      category: 'ELEVATOR',
    });
    expect(triage.status).toBe('fallback');
    expect(triage.workflowId).toBe('ticket-triage');
    expect(triage.data.safetyHazard).toBe(true);
    expect(triage.data.urgency).toBe('HIGH');

    const receipt = await n8nWorkflowService.parseReceipt({
      rawText: 'Deccan Electricals\nCorridor LEDs\nTotal ₹14500',
    });
    expect(receipt.data.merchantName).toBe('Deccan Electricals');
    expect(receipt.data.totalAmount).toBe(14500);
    expect(receipt.data.category).toBe('ELECTRICAL');

    const kyc = await n8nWorkflowService.screenCommercialTenantKyc({
      tenantName: 'Blue Dart Retail Express',
      gstin: '29AABCS1429B1Z1',
    });
    expect(kyc.data.gstinValid).toBe(true);
    expect(kyc.data.kycVerdict).toBe('CLEARED');

    const lease = await n8nWorkflowService.calculateLeaseEscalation({
      currentMonthlyRent: 100000,
      escalationPercentage: 10,
    });
    expect(lease.data.escalatedMonthlyRent).toBe(110000);
    expect(lease.data.netPayableByTenant).toBe(118800);

    const sos = await n8nWorkflowService.triageSosIncident({
      emergencyType: 'MEDICAL',
      location: 'Tower B Lobby',
    });
    expect(sos.data.priority).toBe('CRITICAL');
    expect(sos.data.trustCheck.requiresHumanApproval).toBe(true);
  });

  it('classifies Trust Check risk accurately', () => {
    const high = evaluateMobileTrustCheck({
      actionKey: 'lease-escalation',
      summary: 'Commercial rent revision',
      financialImpactInr: 120000,
      mutatesLegalOrKyc: true,
    });
    expect(high.riskLevel).toBe('HIGH');
    expect(high.requiresHumanApproval).toBe(true);

    const low = evaluateMobileTrustCheck({
      actionKey: 'read-only-summary',
      summary: 'View shift summary',
    });
    expect(low.riskLevel).toBe('LOW');
    expect(low.requiresHumanApproval).toBe(false);
  });
});
