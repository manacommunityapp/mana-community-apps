jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

import apiClient from '@/services/apiClient';
import { healthIntelligenceService } from '@/services/healthIntelligenceService';

const api = apiClient as unknown as Record<'get' | 'post' | 'patch' | 'delete', jest.Mock>;

beforeEach(() => jest.clearAllMocks());

describe('healthIntelligenceService', () => {
  it('returns empty observations without inventing data when server returns empty list', async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    await expect(healthIntelligenceService.getObservations('p-1')).resolves.toEqual([]);
  });

  it('propagates failure instead of fabricating fallback biomarkers', async () => {
    api.get.mockRejectedValueOnce(new Error('network down'));
    await expect(healthIntelligenceService.getBiomarkerTrend('p-1', 'VITAMIN_D')).rejects.toThrow('network down');
  });

  it('extracts and verifies lab report measurements through backend endpoints', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        extractionUuid: 'ext-1',
        patientId: 'p-1',
        status: 'PENDING_VERIFICATION',
        extractedMeasurements: [
          { biomarkerCode: 'HBA1C', biomarkerName: 'HbA1c', category: 'METABOLIC', numericValue: 5.6, unit: '%', statusFlag: 'NORMAL', confidence: 'HIGH', needsVerification: true },
        ],
        warnings: [],
      },
    });
    const ext = await healthIntelligenceService.extractReportText({
      patientId: 'p-1',
      rawText: 'HbA1c: 5.6 %',
    });
    expect(api.post).toHaveBeenCalledWith('/health/intelligence/reports/extract', {
      patientId: 'p-1',
      rawText: 'HbA1c: 5.6 %',
    });
    expect(ext.extractionUuid).toBe('ext-1');

    api.post.mockResolvedValueOnce({
      data: [{ id: 1, observationUuid: 'obs-1', biomarkerCode: 'HBA1C', numericValue: 5.6, unit: '%' }],
    });
    const saved = await healthIntelligenceService.verifyExtraction('ext-1', {
      createMedicalRecordIfAbsent: true,
      measurements: ext.extractedMeasurements,
    });
    expect(api.post).toHaveBeenCalledWith('/health/intelligence/extractions/ext-1/verify', {
      createMedicalRecordIfAbsent: true,
      measurements: ext.extractedMeasurements,
    });
    expect(saved).toHaveLength(1);
  });

  it('grants and revokes granular sharing consents', async () => {
    api.post.mockResolvedValueOnce({
      data: { grantUuid: 'g-1', granteeName: 'Dr. Rao', granteeRole: 'DOCTOR', allowedScopes: ['LAB_REPORTS'], revoked: false },
    });
    const granted = await healthIntelligenceService.grantConsent({
      patientId: 'p-1',
      granteeName: 'Dr. Rao',
      granteeRole: 'DOCTOR',
      allowedScopes: ['LAB_REPORTS'],
      purpose: 'Consultation',
      durationDays: 30,
    });
    expect(granted.grantUuid).toBe('g-1');

    api.delete.mockResolvedValueOnce({ data: { grantUuid: 'g-1', revoked: true } });
    const revoked = await healthIntelligenceService.revokeConsent('g-1');
    expect(api.delete).toHaveBeenCalledWith('/health/intelligence/consents/g-1');
    expect(revoked.revoked).toBe(true);
  });

  it('creates consented AI session and asks grounded question', async () => {
    api.post.mockResolvedValueOnce({
      data: { sessionUuid: 's-1', patientId: 'p-1', aiConsentAcked: true },
    });
    const session = await healthIntelligenceService.createAiSession({ patientId: 'p-1', aiConsentAcked: true });
    expect(session.sessionUuid).toBe('s-1');

    api.post.mockResolvedValueOnce({
      data: { id: 9, role: 'ASSISTANT', content: 'Vitamin D increased by 8 ng/mL.', sources: [{ sourceType: 'BIOMARKER_OBSERVATION', title: 'Vitamin D' }] },
    });
    const msg = await healthIntelligenceService.askAiAssistant('s-1', 'Explain my Vitamin D');
    expect(msg.sources).toHaveLength(1);
  });

  it('compares two reports and fetches consented shared records', async () => {
    api.get.mockResolvedValueOnce({
      data: { patientId: 'p-1', baselineDate: '2026-09-01', comparisonDate: '2026-12-20', rows: [{ biomarkerCode: 'VITAMIN_D', delta: 8 }], missingInBaseline: [], missingInComparison: [] },
    });
    const cmp = await healthIntelligenceService.compareReports('p-1', '2026-09-01', '2026-12-20');
    expect(cmp.rows).toHaveLength(1);

    api.get.mockResolvedValueOnce({ data: [] });
    await expect(healthIntelligenceService.listSharedWithMe()).resolves.toEqual([]);
  });
});
