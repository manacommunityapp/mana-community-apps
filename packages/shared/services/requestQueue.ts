import { durableStorageAdapter } from './storageAdapter';
import { currentAppId } from '@/platform/currentApp';

const QUEUE_KEY = '@mana/request_queue_v2';
const SEQ_KEY = '@mana/request_queue_seq_v2';

/** Legacy v1 storage keys from app schema ≤ 5.1 (guard tablet offline queue). */
export const LEGACY_QUEUE_KEY_V1 = '@mana/request_queue_v1';
export const LEGACY_SEQ_KEY_V1 = '@mana/request_queue_seq_v1';
const MAX_RETRIES = 5;

/**
 * Serialises drains across the whole process. Without this, a foreground sync
 * and a background-task sync can both call `processQueue`, and the second call
 * rehydrates the first call's IN_FLIGHT item back to PENDING — executing the
 * same gate/billing mutation twice.
 */
let drainChain: Promise<unknown> = Promise.resolve();

export interface QueueIdentity {
  userId: number;
  communityId: number | null;
  appId?: string;
  workspaceId?: string | number | null;
  roleVersion?: string | null;
}

export function resolveQueueRoleVersion(roles: string[], roleChangedAt?: string | null): string {
  const normalizedRoles = roles
    .map((r) => String(r ?? '').trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
  return roleChangedAt ? `${roleChangedAt}|${normalizedRoles}` : normalizedRoles;
}

function withIdentityContext(identity: QueueIdentity): QueueIdentity {
  return {
    ...identity,
    appId: identity.appId ?? currentAppId,
  };
}

export type QueueOperation =
  | { type: 'MARK_BILL_PAID'; billId: string }
  | { type: 'VISITOR_CHECK_IN'; passCode: string; gate: string; visitorName?: string }
  | { type: 'VISITOR_CHECK_OUT'; passCode: string; gate: string }
  | { type: 'EXPRESS_CLEARANCE'; passCode: string; gate: string }
  /** A visitor turned away while the tablet was offline; the pass is denied once it is back. */
  | { type: 'VISITOR_DENY'; passId: number; passCode: string }
  /** Visitor photo saved on the tablet while offline; uploaded once the entry syncs. */
  | { type: 'VISITOR_PHOTO'; passId: number; passCode: string; photoKey: string }
  | {
      type: 'GATE_VISITOR_CHECK_IN';
      entityId?: number;
      passCode: string;
      gate: string;
      direction?: 'PICKUP' | 'DROP' | 'CHECK_IN' | 'CHECK_OUT';
      visitorName?: string;
      passNonce: string;
      localSeq: number;
      deviceId: string;
      deviceSignature: string;
      occurredAt: string;
    }
  | {
      type: 'GATE_SCHOOL_BUS_ENTRY';
      entityId?: number;
      passCode: string;
      gate: string;
      direction: 'PICKUP' | 'DROP' | 'CHECK_IN' | 'CHECK_OUT';
      passNonce: string;
      localSeq: number;
      deviceId: string;
      deviceSignature: string;
      occurredAt: string;
    }
  | {
      type: 'GATE_DIGITAL_PASS_SCAN';
      entityId?: number;
      passCode: string;
      gate: string;
      direction?: 'PICKUP' | 'DROP' | 'CHECK_IN' | 'CHECK_OUT';
      passNonce: string;
      localSeq: number;
      deviceId: string;
      deviceSignature: string;
      occurredAt: string;
    };

export interface QueuedRequest {
  id: string;
  seqId: number;
  operation: QueueOperation;
  identity: QueueIdentity;
  retryCount: number;
  createdAt: string;
  status: 'PENDING' | 'IN_FLIGHT' | 'CONFLICT' | 'FAILED';
  lastError?: string;
  conflictAt?: string;
}

/** Gate entries already happened, so they are kept until the server answers, however long that takes. */
function isGateEntry(operation: QueueOperation): boolean {
  return operation.type.startsWith('GATE_');
}

let mutex: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function withMutex<T>(fn: () => Promise<T>): Promise<T> {
  const result = mutex.then(fn);
  mutex = result.then(() => {}, () => {});
  return result;
}

async function allocateSeqId(): Promise<number> {
  const raw = await durableStorageAdapter.getItem(SEQ_KEY);
  const prev = raw ? parseInt(raw, 10) || 0 : 0;
  const next = prev + 1;
  await durableStorageAdapter.setItem(SEQ_KEY, String(next));
  return next;
}

async function readQueue(): Promise<QueuedRequest[]> {
  const raw = await durableStorageAdapter.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Normalize any legacy records without seqId while preserving insertion order
    return parsed
      .map((item, idx) => ({
        ...item,
        seqId: typeof item.seqId === 'number' ? item.seqId : idx + 1,
      }))
      .sort((a, b) => a.seqId - b.seqId);
  } catch {
    return [];
  }
}

async function writeQueue(queue: QueuedRequest[]): Promise<void> {
  const sorted = [...queue].sort((a, b) => a.seqId - b.seqId);
  await durableStorageAdapter.setItem(QUEUE_KEY, JSON.stringify(sorted));
}

function belongsTo(entry: QueuedRequest, identity: QueueIdentity): boolean {
  const entryApp = entry.identity.appId ?? 'community';
  const callerApp = identity.appId ?? currentAppId;
  return (
    entry.identity.userId === identity.userId &&
    entry.identity.communityId === identity.communityId &&
    entryApp === callerApp &&
    (entry.identity.workspaceId ?? null) === (identity.workspaceId ?? null)
  );
}

export const requestQueue = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /**
   * App-boot crash recovery: resets any items left stuck in `IN_FLIGHT`
   * after a process crash/battery kill back to `PENDING` so they retry at head of FIFO.
   */
  async rehydrateInFlight(): Promise<number> {
    let recovered = 0;
    await withMutex(async () => {
      const queue = await readQueue();
      let changed = false;
      for (const item of queue) {
        if (item.status === 'IN_FLIGHT') {
          item.status = 'PENDING';
          recovered++;
          changed = true;
        }
      }
      if (changed) await writeQueue(queue);
    });
    if (recovered > 0) notify();
    return recovered;
  },

  async enqueueMarkBillPaid(billId: string, identity: QueueIdentity): Promise<string> {
    if (!billId || !Number.isFinite(identity.userId) || identity.userId <= 0) {
      throw new Error('A bill id and signed-in user are required to queue this operation.');
    }
    const id = `mark-bill-paid-${identity.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let queuedId = id;
    await withMutex(async () => {
      const queue = await readQueue();
      const existing = queue.find(
        (entry) =>
          entry.operation.type === 'MARK_BILL_PAID' &&
          entry.operation.billId === billId &&
          belongsTo(entry, identity) &&
          (entry.status === 'PENDING' || entry.status === 'IN_FLIGHT')
      );
      if (existing) {
        queuedId = existing.id;
        return;
      }
      const seqId = await allocateSeqId();
      queue.push({
        id,
        seqId,
        operation: { type: 'MARK_BILL_PAID', billId },
        identity: withIdentityContext(identity),
        retryCount: 0,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      });
      await writeQueue(queue);
    });
    notify();
    return queuedId;
  },

  async enqueue(operation: QueueOperation, identity: QueueIdentity, customId?: string): Promise<QueuedRequest> {
    if (!Number.isFinite(identity.userId) || identity.userId <= 0) {
      throw new Error('Signed-in identity required to queue offline operation.');
    }
    const id = customId || `op-${operation.type.toLowerCase()}-${identity.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let created!: QueuedRequest;

    await withMutex(async () => {
      const queue = await readQueue();
      const existing = queue.find((item) => item.id === id);
      if (existing) {
        created = existing;
        return;
      }
      const seqId = await allocateSeqId();
      created = {
        id,
        seqId,
        operation,
        identity: withIdentityContext(identity),
        retryCount: 0,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      };
      queue.push(created);
      await writeQueue(queue);
    });
    notify();
    return created;
  },

  /**
   * Durably commits a guard gate check-in / exit / express scan with a
   * monotonic `seqId` before flashing optimistic UI clearance.
   */
  async enqueueGuardOperation(
    operation: Exclude<QueueOperation, { type: 'MARK_BILL_PAID' }>,
    identity: QueueIdentity
  ): Promise<QueuedRequest> {
    if (!Number.isFinite(identity.userId) || identity.userId <= 0) {
      throw new Error('Signed-in guard identity required to queue gate operation.');
    }
    const id = `guard-${operation.type.toLowerCase()}-${identity.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let created!: QueuedRequest;

    await withMutex(async () => {
      const queue = await readQueue();
      const seqId = await allocateSeqId();
      created = {
        id,
        seqId,
        operation,
        identity: withIdentityContext(identity),
        retryCount: 0,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      };
      queue.push(created);
      await writeQueue(queue);
    });
    notify();
    return created;
  },

  /**
   * Drains pending items strictly in `seqId ASC` FIFO order.
   * - Marks current head `IN_FLIGHT` atomically before network dispatch.
   * - Halts immediately on transient network/5xx errors so later items cannot overtake earlier ones.
   * - Quarantines 409/4xx conflicts into Dead-Letter Conflict Queue (`CONFLICT`), keeping subsequent gate entries unblocked.
   */
  async processQueue(
    identity: QueueIdentity,
    executor: (req: QueuedRequest) => Promise<void>
  ): Promise<{ processed: number; succeeded: number; failed: number; conflicts: number }> {
    const run = async () => {
      await this.rehydrateInFlight();

      const queue = (await this.getAll()).filter(
        (req) => belongsTo(req, identity) && req.status === 'PENDING'
      );
      const result = { processed: 0, succeeded: 0, failed: 0, conflicts: 0 };

      for (const req of queue) {
        result.processed++;

        // Transition to IN_FLIGHT durably prior to execution
        await withMutex(async () => {
          const current = await readQueue();
          const item = current.find((entry) => entry.id === req.id);
          if (item) {
            item.status = 'IN_FLIGHT';
            await writeQueue(current);
          }
        });

        try {
          await executor(req);
          await this.remove(req.id);
          result.succeeded++;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          const conflict = status === 409 || status === 400 || status === 404 || status === 422;
          const retryable = !conflict && (status === undefined || status === 408 || status === 429 || status >= 500);

          await withMutex(async () => {
            const current = await readQueue();
            const item = current.find((entry) => entry.id === req.id);
            if (!item) return;
            item.retryCount++;
            item.lastError = conflict
              ? 'The server reported a conflict. Review this item before retrying.'
              : 'The server has not confirmed this operation.';
            if (conflict) item.conflictAt = new Date().toISOString();
            item.status = conflict
              ? 'CONFLICT'
              : !isGateEntry(item.operation) && (!retryable || item.retryCount >= MAX_RETRIES)
                ? 'FAILED'
                : 'PENDING';
            await writeQueue(current);
          });
          notify();

          if (conflict) {
            result.conflicts++;
            // Poison item quarantined to DLQ; proceed draining remaining items
            continue;
          }

          result.failed++;
          // Strict FIFO enforcement: stop draining immediately on transient failure
          break;
        }
      }
      return result;
    };

    const next = drainChain.then(run, run);
    drainChain = next.then(() => undefined, () => undefined);
    return next;
  },

  async remove(id: string): Promise<void> {
    let photoKeyToDelete: string | undefined;
    await withMutex(async () => {
      const current = await readQueue();
      const target = current.find((entry) => entry.id === id);
      if (target?.operation.type === 'VISITOR_PHOTO') {
        photoKeyToDelete = target.operation.photoKey;
      }
      await writeQueue(current.filter((entry) => entry.id !== id));
    });
    if (photoKeyToDelete) {
      await durableStorageAdapter.removeItem(photoKeyToDelete).catch(() => undefined);
    }
    notify();
  },

  async retry(id: string): Promise<void> {
    await withMutex(async () => {
      const queue = await readQueue();
      const entry = queue.find((item) => item.id === id && (item.status === 'FAILED' || item.status === 'CONFLICT'));
      if (!entry) return;
      entry.status = 'PENDING';
      entry.retryCount = 0;
      entry.lastError = undefined;
      entry.conflictAt = undefined;
      await writeQueue(queue);
    });
    notify();
  },

  async getAll(): Promise<QueuedRequest[]> {
    return withMutex(readQueue);
  },

  async getConflicts(identity?: QueueIdentity): Promise<QueuedRequest[]> {
    const all = await this.getAll();
    return all.filter(
      (entry) =>
        (entry.status === 'CONFLICT' || entry.status === 'FAILED') &&
        (!identity || belongsTo(entry, identity))
    );
  },

  /**
   * Evicts or fails stale queued mutations when the active community, role version,
   * or authorized operations change mid-session (Finding 03).
   */
  async evictStaleForContext(params: {
    userId: number;
    activeCommunityId: number | null;
    activeAppId?: string;
    currentRoleVersion?: string | null;
    allowedOperationTypes?: Set<QueueOperation['type']>;
    reason?: string;
  }): Promise<number> {
    const appScope = params.activeAppId ?? currentAppId;
    const removedPhotoKeys: string[] = [];
    let evicted = 0;

    await withMutex(async () => {
      const queue = await readQueue();
      const next: QueuedRequest[] = [];
      for (const entry of queue) {
        const isTargetUser =
          entry.identity.userId === params.userId &&
          (entry.identity.appId ?? 'community') === appScope &&
          (entry.status === 'PENDING' || entry.status === 'IN_FLIGHT');
        if (!isTargetUser) {
          next.push(entry);
          continue;
        }

        const communityChanged = entry.identity.communityId !== params.activeCommunityId;
        const operationForbidden =
          params.allowedOperationTypes != null &&
          !params.allowedOperationTypes.has(entry.operation.type);
        const roleVersionChanged =
          Boolean(params.currentRoleVersion) &&
          Boolean(entry.identity.roleVersion) &&
          entry.identity.roleVersion !== params.currentRoleVersion;

        if (!communityChanged && !operationForbidden && !roleVersionChanged) {
          next.push(entry);
          continue;
        }

        evicted++;
        if (isGateEntry(entry.operation) && operationForbidden) {
          entry.status = 'FAILED';
          entry.lastError =
            params.reason ?? 'Guard or shift authorization changed before offline sync.';
          next.push(entry);
        } else if (entry.operation.type === 'VISITOR_PHOTO' && communityChanged) {
          removedPhotoKeys.push(entry.operation.photoKey);
        } else if (!isGateEntry(entry.operation)) {
          // Drop stale non-gate pending actions when workspace or roles change.
        } else {
          // Physical gate entry from an earlier shift in another society or stale role version:
          // fail explicitly so it never replays silently under the new community context.
          entry.status = 'FAILED';
          entry.lastError =
            params.reason ?? 'Community or role context changed before offline sync.';
          next.push(entry);
        }
      }
      if (evicted > 0) {
        await writeQueue(next);
      }
    });

    for (const key of removedPhotoKeys) {
      await durableStorageAdapter.removeItem(key).catch(() => undefined);
    }
    if (evicted > 0) notify();
    return evicted;
  },

  /**
   * Removes pending non-gate mutations for a signed-out user in the current app
   * while preserving un-synced physical gate entries until a guard completes sync.
   */
  async pruneNonGatePendingForUser(userId: number, activeAppId?: string): Promise<number> {
    if (!Number.isFinite(userId) || userId <= 0) return 0;
    const appScope = activeAppId ?? currentAppId;
    let removed = 0;

    await withMutex(async () => {
      const queue = await readQueue();
      const next = queue.filter((entry) => {
        const match =
          entry.identity.userId === userId &&
          (entry.identity.appId ?? 'community') === appScope &&
          (entry.status === 'PENDING' || entry.status === 'IN_FLIGHT') &&
          !isGateEntry(entry.operation) &&
          entry.operation.type !== 'VISITOR_DENY' &&
          entry.operation.type !== 'VISITOR_PHOTO';
        if (match) removed++;
        return !match;
      });
      if (removed > 0) {
        await writeQueue(next);
      }
    });

    if (removed > 0) notify();
    return removed;
  },

  /**
   * One-shot schema upgrade: app v5.1 → v5.2
   *
   * Guard tablets running schema v5.1 persisted the offline queue under
   * `@mana/request_queue_v1` with a simplified `QueuedRequestV1` shape
   * (no `seqId`, no `status` field — only `id`, `operation`, `identity`,
   * `retryCount`, `createdAt`). On first boot after the upgrade this
   * function migrates those entries into the v2 shape and clears the
   * legacy key so the migration never runs twice.
   *
   * @returns Number of entries migrated (0 when already on v2).
   */
  async migrateQueueV1toV2(): Promise<number> {
    const raw = await durableStorageAdapter.getItem(LEGACY_QUEUE_KEY_V1);
    if (!raw) return 0;

    let legacyEntries: Array<{
      id: string;
      operation: QueueOperation;
      identity: QueueIdentity;
      retryCount?: number;
      createdAt?: string;
    }>;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        await durableStorageAdapter.setItem(`${LEGACY_QUEUE_KEY_V1}.corrupt`, raw).catch(() => undefined);
        await durableStorageAdapter.removeItem(LEGACY_QUEUE_KEY_V1);
        await durableStorageAdapter.removeItem(LEGACY_SEQ_KEY_V1);
        return 0;
      }
      legacyEntries = parsed;
    } catch {
      // Corrupt v1 data — quarantine the raw blob for support, then reset.
      await durableStorageAdapter.setItem(`${LEGACY_QUEUE_KEY_V1}.corrupt`, raw).catch(() => undefined);
      await durableStorageAdapter.removeItem(LEGACY_QUEUE_KEY_V1);
      await durableStorageAdapter.removeItem(LEGACY_SEQ_KEY_V1);
      return 0;
    }

    const migrated = await withMutex(async () => {
      // Don't overwrite any entries already in v2
      const existing = await readQueue();
      const existingIds = new Set(existing.map((e) => e.id));

      const toAdd: QueuedRequest[] = legacyEntries
        .filter((e) => !existingIds.has(e.id))
        .map((e, idx) => ({
          id: e.id,
          seqId: existing.length + idx + 1,
          operation: e.operation,
          identity: e.identity,
          retryCount: e.retryCount ?? 0,
          createdAt: e.createdAt ?? new Date().toISOString(),
          status: 'PENDING' as const,
        }));

      if (toAdd.length > 0) {
        await writeQueue([...existing, ...toAdd]);
      }
      return toAdd.length;
    });

    // Clear legacy keys — migration is idempotent via existingIds check above
    await durableStorageAdapter.removeItem(LEGACY_QUEUE_KEY_V1);
    await durableStorageAdapter.removeItem(LEGACY_SEQ_KEY_V1);

    if (migrated > 0) notify();
    return migrated;
  },
};
