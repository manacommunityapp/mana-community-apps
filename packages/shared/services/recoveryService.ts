import api from './apiClient';
import type {
  GateEvaluation,
  GstBackfillJob,
  SurgicalPitrRestoreResult,
} from '@/types/recovery';

export function formatRupees(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export const recoveryService = {
  async seedGstDemo(): Promise<GstBackfillJob> {
    const res = await api.post<GstBackfillJob>('/recovery/backfill/seed-demo');
    return res.data;
  },

  async listBackfillJobs(): Promise<GstBackfillJob[]> {
    const res = await api.get<GstBackfillJob[]>('/recovery/backfill/jobs');
    return res.data;
  },

  async executeAdaptiveChunk(jobId: string, replicaLagMs: number): Promise<GstBackfillJob> {
    const res = await api.post<{ job: GstBackfillJob }>('/recovery/backfill/chunk', {
      jobId,
      replicaLagMs,
      primaryCpuPct: 40,
      lockWaitCount: 0,
    });
    return res.data.job;
  },

  async toggleEmergencyOverride(societyId: number, enabled: boolean): Promise<void> {
    await api.post('/recovery/rfid/emergency-override', {
      societyId,
      enabled,
      activatedBy: 'MOBILE_ONCALL_SRE',
    });
  },

  async evaluateGateEntry(societyId: number, tagId: string): Promise<GateEvaluation> {
    const res = await api.get<GateEvaluation>('/recovery/rfid/gate-evaluate', {
      params: { societyId, tagId },
    });
    return res.data;
  },

  async executePitrRestore(societyId: number): Promise<SurgicalPitrRestoreResult> {
    const res = await api.post<SurgicalPitrRestoreResult>('/recovery/rfid/pitr-restore', undefined, {
      params: { societyId, actorName: 'MOBILE_SRE_PITR' },
    });
    return res.data;
  },
};
