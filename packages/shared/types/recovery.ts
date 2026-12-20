export type BackfillJobStatus = 'DRY_RUN' | 'RUNNING' | 'PAUSED_REPLICA_LAG' | 'COMPLETED';

export type GateAccessDecision =
  | 'ALLOW_ACTIVE'
  | 'PROVISIONAL_EMERGENCY_PASS'
  | 'DENY_INACTIVE'
  | 'DENY_BLACKLISTED';

export interface GstBackfillJob {
  jobId: string;
  incidentRef: string;
  status: BackfillJobStatus;
  affectedSocieties: number;
  affectedFlats: number;
  processedItems: number;
  totalDeltaPaise: number;
  currentBatchSize: number;
  lastReplicaLagMs: number;
  sleepIntervalMs: number;
}

export interface GateEvaluation {
  tagId: string;
  societyId: number;
  decision: GateAccessDecision;
  emergencyOverrideApplied: boolean;
  message: string;
}

export interface SurgicalPitrRestoreResult {
  societyId: number;
  restoredCount: number;
  skippedBlacklistedOrUntouched: number;
  overrideAutoCleared: boolean;
}
