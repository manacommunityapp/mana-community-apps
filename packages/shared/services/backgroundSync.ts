import NetInfo from '@react-native-community/netinfo';
import api from './apiClient';
import { useAuth } from '@/hooks/useAuth';
import { currentAppId } from '@/platform/currentApp';
import { requestQueue, QueuedRequest, QueueIdentity } from './requestQueue';
import { offlineGateEngine, type BatchSyncResponse } from './offlineGateEngine';
import { durableStorageAdapter } from './storageAdapter';

export type SyncStatus = 'IDLE' | 'SYNCING' | 'ERROR';

export interface SyncResult {
  processed: number;
  succeeded: number;
  failed: number;
  conflicts: ConflictRecord[];
}

export interface ConflictRecord {
  requestId: string;
  url: string;
  method: string;
  serverResponse?: string;
  detectedAt: string;
}

type SyncListener = (status: SyncStatus, pending: number, conflicts: number) => void;

const listeners = new Set<SyncListener>();
let currentStatus: SyncStatus = 'IDLE';
let conflictLog: ConflictRecord[] = [];
let running = false;
/** Work was queued while a sync was running, so another pass is needed. */
let runAgain = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const RETRY_BACKOFF_MS = [5_000, 15_000, 30_000, 60_000, 300_000];

function clearRetryTimer(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

function sameQueueIdentity(a: QueueIdentity, b: QueueIdentity): boolean {
  return (
    a.userId === b.userId &&
    a.communityId === b.communityId &&
    (a.appId ?? 'community') === (b.appId ?? currentAppId) &&
    (a.workspaceId ?? null) === (b.workspaceId ?? null)
  );
}

function scheduleRetry(identity: QueueIdentity, queue: QueuedRequest[]): void {
  clearRetryTimer();
  const pending = queue
    .filter((item) => item.status === 'PENDING' && sameQueueIdentity(item.identity, identity))
    .sort((a, b) => a.seqId - b.seqId);
  if (pending.length === 0) return;

  const attempts = Math.max(1, pending[0].retryCount);
  const delayTier = Math.min(attempts - 1, RETRY_BACKOFF_MS.length - 1);
  const delay = Math.round(RETRY_BACKOFF_MS[delayTier] * (0.8 + Math.random() * 0.4));
  retryTimer = setTimeout(() => {
    retryTimer = null;
    const activeIdentity = currentIdentity();
    if (!activeIdentity || !sameQueueIdentity(activeIdentity, identity)) return;
    void backgroundSync.run().catch(() => undefined);
  }, delay);
}

function emit(pending: number) {
  for (const l of listeners) l(currentStatus, pending, conflictLog.length);
}

function currentIdentity(): QueueIdentity | null {
  const { user, activePersona } = useAuth.getState();
  if (!user?.id) return null;
  return {
    userId: Number(user.id),
    communityId: user.communityId ?? null,
    appId: currentAppId,
    workspaceId: activePersona ?? null,
  };
}

function operationEndpoint(op: QueuedRequest['operation']): string {
  switch (op.type) {
    case 'MARK_BILL_PAID':
      return `/personal-finance/bills/${encodeURIComponent(op.billId)}/mark-paid`;
    case 'EXPRESS_CLEARANCE':
      return '/v1/partners/delivery/verify';
    case 'VISITOR_CHECK_IN':
      return `/visitors/code/${encodeURIComponent(op.passCode)}/check-in`;
    case 'VISITOR_CHECK_OUT':
      return `/visitors/code/${encodeURIComponent(op.passCode)}`;
    case 'VISITOR_DENY':
      return `/visitors/${op.passId}/deny`;
    case 'VISITOR_PHOTO':
      return `/visitors/${op.passId}/photo`;
    case 'GATE_VISITOR_CHECK_IN':
    case 'GATE_SCHOOL_BUS_ENTRY':
    case 'GATE_DIGITAL_PASS_SCAN':
      return '/v1/sync/push';
  }
}

async function refreshConflicts(identity: QueueIdentity): Promise<void> {
  const queue = await requestQueue.getAll();
  conflictLog = queue
    .filter((item) => item.status === 'CONFLICT' && sameQueueIdentity(item.identity, identity))
    .map((item) => ({ requestId: item.id, url: operationEndpoint(item.operation), method: 'POST', detectedAt: item.conflictAt ?? item.createdAt }));
}

export const backgroundSync = {
  async refresh(): Promise<void> {
    const identity = currentIdentity();
    if (!identity) {
      conflictLog = [];
      emit(0);
      return;
    }
    await refreshConflicts(identity);
    const queue = await requestQueue.getAll();
    emit(queue.filter((item) => item.status === 'PENDING' && sameQueueIdentity(item.identity, identity)).length);
  },

  addListener(listener: SyncListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getStatus(): SyncStatus { return currentStatus; },
  getConflicts(): ConflictRecord[] { return [...conflictLog]; },

  async clearConflict(requestId: string): Promise<void> {
    await requestQueue.remove(requestId);
    conflictLog = conflictLog.filter((c) => c.requestId !== requestId);
    const identity = currentIdentity();
    const pending = identity ? (await requestQueue.getAll()).filter((item) => sameQueueIdentity(item.identity, identity) && item.status === 'PENDING').length : 0;
    emit(pending);
  },

  async run(): Promise<SyncResult> {
    if (running) {
      runAgain = true;
      return { processed: 0, succeeded: 0, failed: 0, conflicts: [] };
    }
    const identity = currentIdentity();
    if (!identity) return { processed: 0, succeeded: 0, failed: 0, conflicts: [] };
    clearRetryTimer();
    running = true;
    try {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected || netState.isInternetReachable === false) {
        const pending = (await requestQueue.getAll()).filter((item) => item.status === 'PENDING' && sameQueueIdentity(item.identity, identity));
        emit(pending.length);
        return { processed: 0, succeeded: 0, failed: 0, conflicts: [] };
      }

      currentStatus = 'SYNCING';
      const queued = (await requestQueue.getAll()).filter((item) => sameQueueIdentity(item.identity, identity) && item.status === 'PENDING');
      emit(queued.length);

      const result: SyncResult = { processed: 0, succeeded: 0, failed: 0, conflicts: [] };
      const batchConflicts: ConflictRecord[] = [];
      const gateQueued = queued.filter(
        (q) =>
          q.operation.type === 'GATE_VISITOR_CHECK_IN' ||
          q.operation.type === 'GATE_SCHOOL_BUS_ENTRY' ||
          q.operation.type === 'GATE_DIGITAL_PASS_SCAN',
      );
      let gateBatchError: unknown = null;

      // Reconcile signed offline gate entries as an ordered atomic batch via /api/v1/sync/push
      if (gateQueued.length > 0 && identity.communityId != null) {
        const firstGateOp = gateQueued[0].operation as Extract<
          QueuedRequest['operation'],
          { deviceId: string }
        >;
        const deviceId = firstGateOp.deviceId || (await offlineGateEngine.getOrCreateDeviceId());
        try {
          const mutations = gateQueued.map((q) => {
            const op = q.operation as Extract<QueuedRequest['operation'], { deviceId: string }>;
            const entityType =
              op.type === 'GATE_SCHOOL_BUS_ENTRY'
                ? 'SCHOOL_BUS_ENTRY'
                : op.type === 'GATE_DIGITAL_PASS_SCAN'
                ? 'DIGITAL_PASS'
                : 'VISITOR_PASS';
            return {
              clientMutationId: q.id,
              entityType,
              entityId: op.entityId ?? null,
              operation: 'UPDATE',
              payloadJson: JSON.stringify({
                passCode: op.passCode,
                childId: op.entityId,
                direction: op.direction ?? 'PICKUP',
                action: op.direction === 'CHECK_OUT' ? 'CHECK_OUT' : 'CHECK_IN',
                gate: op.gate,
              }),
              clientTimestamp: op.occurredAt,
              localSeq: op.localSeq,
              passNonce: op.passNonce,
              passCode: op.passCode,
              gateName: op.gate,
              deviceSignature: op.deviceSignature,
            };
          });

          const pushRes = await api.post<BatchSyncResponse>('/v1/sync/push', {
            userId: identity.userId,
            deviceId,
            communityId: identity.communityId,
            mutations,
          });
          const ackMap = new Map((pushRes.data?.acks ?? []).map((a) => [a.clientMutationId, a]));

          for (const req of gateQueued) {
            const ack = ackMap.get(req.id);
            // No answer for this entry: leave it queued and send it again.
            if (!ack) continue;
            result.processed++;
            if (ack.status === 'APPLIED') {
              await requestQueue.remove(req.id);
              result.succeeded++;
            } else {
              // Quarantine conflict / replay rejection in DLQ while preserving other synced items
              await requestQueue.remove(req.id);
              result.failed++;
              if (
                (ack.status === 'REJECTED_REPLAY' || ack.status === 'REJECTED') &&
                req.operation.type === 'GATE_VISITOR_CHECK_IN' &&
                req.operation.entityId != null
              ) {
                const rejectedPassId = req.operation.entityId;
                const stalePhotos = queued.filter(
                  (q) => q.operation.type === 'VISITOR_PHOTO' && q.operation.passId === rejectedPassId,
                );
                for (const photoReq of stalePhotos) {
                  await requestQueue.remove(photoReq.id);
                }
              }
              batchConflicts.push({
                requestId: req.id,
                url: '/v1/sync/push',
                method: 'POST',
                serverResponse: `${ack.status}: ${ack.conflictReason || ack.message}`,
                detectedAt: new Date().toISOString(),
              });
            }
          }

          await api
            .post('/v1/sync/pull', {
              userId: identity.userId,
              deviceId,
              communityId: identity.communityId,
              sinceChangeId: pushRes.data?.newCheckpointChangeId ?? 0,
            })
            .catch(() => undefined);
          await offlineGateEngine.registerAndRefreshRoster().catch(() => undefined);
        } catch (error) {
          gateBatchError = error;
        }
      }

      const processed = await requestQueue.processQueue(identity, async (req: QueuedRequest) => {
        if (req.operation.type === 'MARK_BILL_PAID') {
          await api.post(`/personal-finance/bills/${encodeURIComponent(req.operation.billId)}/mark-paid`, {}, { headers: { 'Idempotency-Key': req.id } });
        } else if (req.operation.type === 'EXPRESS_CLEARANCE') {
          await api.post('/v1/partners/delivery/verify', { entryCode: req.operation.passCode, gateId: req.operation.gate }, { headers: { 'Idempotency-Key': req.id } });
        } else if (req.operation.type === 'VISITOR_CHECK_IN') {
          // Legacy v1 SQLite migration drain handler (new gate scans use GATE_* signed batch sync below).
          await api.put(`/visitors/code/${encodeURIComponent(req.operation.passCode)}/check-in`, {}, { headers: { 'Idempotency-Key': req.id } });
        } else if (req.operation.type === 'VISITOR_DENY') {
          await api.put(`/visitors/${req.operation.passId}/deny`, {}, { headers: { 'Idempotency-Key': req.id } });
        } else if (req.operation.type === 'VISITOR_PHOTO') {
          const photoUrl = await durableStorageAdapter.getItem(req.operation.photoKey);
          if (photoUrl) {
            await api.put(`/visitors/${req.operation.passId}/photo`, { photoUrl }, { headers: { 'Idempotency-Key': req.id } });
          }
        } else if (req.operation.type === 'VISITOR_CHECK_OUT') {
          // Legacy v1 SQLite migration drain handler (new gate scans use GATE_* signed batch sync below).
          // The server checks a visitor out by pass id, so look the pass up by its code first.
          const pass = await api.get<{ id: number }>(`/visitors/code/${encodeURIComponent(req.operation.passCode)}`);
          await api.put(`/visitors/${pass.data.id}/check-out`, {}, { params: { gate: req.operation.gate }, headers: { 'Idempotency-Key': req.id } });
        } else if (
          req.operation.type === 'GATE_VISITOR_CHECK_IN' ||
          req.operation.type === 'GATE_SCHOOL_BUS_ENTRY' ||
          req.operation.type === 'GATE_DIGITAL_PASS_SCAN'
        ) {
          // Never acknowledge a gate operation unless its signed batch push
          // succeeded and removed it from the durable queue above.
          throw gateBatchError ?? new Error('Gate operation was not reconciled by the batch sync.');
        }
      });
      result.processed += processed.processed;
      result.succeeded += processed.succeeded;
      result.failed += processed.failed;
      await refreshConflicts(identity);
      if (batchConflicts.length > 0) {
        conflictLog = [...conflictLog, ...batchConflicts];
      }
      result.conflicts = [...conflictLog];
      const remaining = (await requestQueue.getAll()).filter((item) => item.status === 'PENDING' && item.identity.userId === identity.userId && item.identity.communityId === identity.communityId);
      currentStatus = result.failed > 0 || processed.conflicts > 0 ? 'ERROR' : 'IDLE';
      emit(remaining.length);
      if (result.failed > 0 && remaining.length > 0) {
        scheduleRetry(identity, remaining);
      } else {
        clearRetryTimer();
      }
      return result;
    } catch (error) {
      currentStatus = 'ERROR';
      const queue = await requestQueue.getAll().catch(() => []);
      scheduleRetry(identity, queue);
      throw error;
    } finally {
      running = false;
      if (runAgain) {
        runAgain = false;
        void this.run().catch(() => undefined);
      }
    }
  },
};
