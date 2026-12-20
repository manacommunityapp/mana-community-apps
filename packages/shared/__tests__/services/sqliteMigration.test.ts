/**
 * sqliteMigration.test.ts
 *
 * Tests the guard-tablet offline queue schema upgrade from app v5.1 → v5.2.
 *
 * In v5.1 the queue was stored under `@mana/request_queue_v1` with a
 * simplified shape (no `seqId`, no `status`). In v5.2 entries live under
 * `@mana/request_queue_v2` with explicit `seqId` and `status` fields.
 *
 * The migration must:
 *   1. Preserve every pending entry — zero data loss.
 *   2. Promote them to `status: 'PENDING'` in v2.
 *   3. Assign monotonically increasing `seqId` values.
 *   4. Remove the legacy v1 key so the migration never runs twice.
 *   5. Not overwrite any entries already written to v2 (idempotency).
 *   6. Handle a corrupt/empty v1 key gracefully (no crash, no double-wipe).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    throw new Error('MMKV not available in Jest');
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  requestQueue,
  LEGACY_QUEUE_KEY_V1,
  LEGACY_SEQ_KEY_V1,
  type QueuedRequest,
  type QueueOperation,
  type QueueIdentity,
} from '@/services/requestQueue';

// ── Helpers ──────────────────────────────────────────────────────────────────

const IDENTITY: QueueIdentity = { userId: 1, communityId: 101 };

function makeV1Entry(overrides: { id: string; operation: QueueOperation }) {
  return {
    id: overrides.id,
    operation: overrides.operation,
    identity: IDENTITY,
    retryCount: 0,
    createdAt: '2026-11-01T08:00:00.000Z',
    // Note: NO seqId, NO status — v5.1 shape
  };
}

const V1_OP_A: QueueOperation = {
  type: 'VISITOR_CHECK_IN',
  passCode: 'ABC123',
  gate: 'GATE-MAIN',
};

const V1_OP_B: QueueOperation = {
  type: 'VISITOR_CHECK_OUT',
  passCode: 'DEF456',
  gate: 'GATE-MAIN',
};

const V1_OP_C: QueueOperation = {
  type: 'EXPRESS_CLEARANCE',
  passCode: 'GHI789',
  gate: 'GATE-BACK',
};

// ── Lifecycle ─────────────────────────────────────────────────────────────────

beforeEach(async () => {
  await AsyncStorage.clear();
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Queue schema v1 → v2 migration', () => {

  it('migrates all v1 entries preserving zero data loss', async () => {
    const v1Entries = [
      makeV1Entry({ id: 'req-001', operation: V1_OP_A }),
      makeV1Entry({ id: 'req-002', operation: V1_OP_B }),
      makeV1Entry({ id: 'req-003', operation: V1_OP_C }),
    ];
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify(v1Entries));

    const migratedCount = await requestQueue.migrateQueueV1toV2();

    expect(migratedCount).toBe(3);

    const v2Queue = await requestQueue.getAll();
    expect(v2Queue).toHaveLength(3);

    const ids = v2Queue.map((e) => e.id);
    expect(ids).toContain('req-001');
    expect(ids).toContain('req-002');
    expect(ids).toContain('req-003');
  });

  it('promotes all migrated entries to status PENDING', async () => {
    const v1Entries = [
      makeV1Entry({ id: 'req-001', operation: V1_OP_A }),
      makeV1Entry({ id: 'req-002', operation: V1_OP_B }),
    ];
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify(v1Entries));

    await requestQueue.migrateQueueV1toV2();

    const v2Queue = await requestQueue.getAll();
    for (const entry of v2Queue) {
      expect(entry.status).toBe('PENDING');
    }
  });

  it('assigns monotonically increasing seqId values', async () => {
    const v1Entries = [
      makeV1Entry({ id: 'req-001', operation: V1_OP_A }),
      makeV1Entry({ id: 'req-002', operation: V1_OP_B }),
      makeV1Entry({ id: 'req-003', operation: V1_OP_C }),
    ];
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify(v1Entries));

    await requestQueue.migrateQueueV1toV2();

    const v2Queue = await requestQueue.getAll();
    const seqIds = v2Queue.map((e) => e.seqId);
    // All seqIds should be unique and increasing
    for (let i = 1; i < seqIds.length; i++) {
      expect(seqIds[i]).toBeGreaterThan(seqIds[i - 1]);
    }
  });

  it('clears the legacy v1 key after migration (idempotent)', async () => {
    const v1Entries = [makeV1Entry({ id: 'req-001', operation: V1_OP_A })];
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify(v1Entries));

    await requestQueue.migrateQueueV1toV2();

    const legacyRaw = await AsyncStorage.getItem(LEGACY_QUEUE_KEY_V1);
    expect(legacyRaw).toBeNull();

    // Running migration a second time returns 0 — no double-write
    const secondRun = await requestQueue.migrateQueueV1toV2();
    expect(secondRun).toBe(0);

    // And the original entry is still in v2
    const v2Queue = await requestQueue.getAll();
    expect(v2Queue).toHaveLength(1);
    expect(v2Queue[0].id).toBe('req-001');
  });

  it('does not overwrite entries already in v2 (idempotency)', async () => {
    // Simulate a partial migration crash: req-001 made it to v2, req-002 did not
    const alreadyInV2: QueuedRequest = {
      id: 'req-001',
      seqId: 1,
      operation: V1_OP_A,
      identity: IDENTITY,
      retryCount: 0,
      createdAt: '2026-11-01T08:00:00.000Z',
      status: 'PENDING',
    };
    // Inject directly into v2 storage
    const v2Key = '@mana/request_queue_v2';
    await AsyncStorage.setItem(v2Key, JSON.stringify([alreadyInV2]));

    // Both entries still in v1
    const v1Entries = [
      makeV1Entry({ id: 'req-001', operation: V1_OP_A }),
      makeV1Entry({ id: 'req-002', operation: V1_OP_B }),
    ];
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify(v1Entries));

    const migrated = await requestQueue.migrateQueueV1toV2();

    // Only req-002 is new
    expect(migrated).toBe(1);

    const v2Queue = await requestQueue.getAll();
    expect(v2Queue).toHaveLength(2);
    expect(v2Queue.filter((e) => e.id === 'req-001')).toHaveLength(1); // not duplicated
  });

  it('handles corrupt v1 data gracefully — no crash, returns 0', async () => {
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, 'this is not valid JSON{{{');

    await expect(requestQueue.migrateQueueV1toV2()).resolves.toBe(0);

    // Legacy key wiped even on parse error
    expect(await AsyncStorage.getItem(LEGACY_QUEUE_KEY_V1)).toBeNull();
    // v2 queue untouched (empty)
    expect(await requestQueue.getAll()).toHaveLength(0);
  });

  it('handles empty v1 array — clears legacy key, migrates 0', async () => {
    await AsyncStorage.setItem(LEGACY_QUEUE_KEY_V1, JSON.stringify([]));

    const count = await requestQueue.migrateQueueV1toV2();

    expect(count).toBe(0);
    expect(await AsyncStorage.getItem(LEGACY_QUEUE_KEY_V1)).toBeNull();
  });

  it('no-ops when v1 key is absent (device already on v5.2)', async () => {
    const count = await requestQueue.migrateQueueV1toV2();
    expect(count).toBe(0);
    expect(await requestQueue.getAll()).toHaveLength(0);
  });
});

describe('rehydrateInFlight — crash recovery on boot', () => {
  it('recovers IN_FLIGHT entries left after app kill to PENDING', async () => {
    // Simulate a guard tablet with 2 entries stuck IN_FLIGHT after battery kill
    const stuck: QueuedRequest[] = [
      {
        id: 'req-flight-1',
        seqId: 1,
        operation: V1_OP_A,
        identity: IDENTITY,
        retryCount: 1,
        createdAt: '2026-11-01T07:55:00.000Z',
        status: 'IN_FLIGHT',
      },
      {
        id: 'req-flight-2',
        seqId: 2,
        operation: V1_OP_B,
        identity: IDENTITY,
        retryCount: 0,
        createdAt: '2026-11-01T07:56:00.000Z',
        status: 'IN_FLIGHT',
      },
      {
        id: 'req-pending',
        seqId: 3,
        operation: V1_OP_C,
        identity: IDENTITY,
        retryCount: 0,
        createdAt: '2026-11-01T07:57:00.000Z',
        status: 'PENDING',
      },
    ];
    const v2Key = '@mana/request_queue_v2';
    await AsyncStorage.setItem(v2Key, JSON.stringify(stuck));

    const recovered = await requestQueue.rehydrateInFlight();

    expect(recovered).toBe(2);

    const all = await requestQueue.getAll();
    const statuses = all.map((e) => e.status);
    // All entries should now be PENDING — no entry left as IN_FLIGHT
    expect(statuses.every((s) => s === 'PENDING')).toBe(true);
    expect(all).toHaveLength(3); // no entries lost
  });
});
