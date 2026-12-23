jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'gate' } } } }));

import { durableStorageAdapter } from '@/services/storageAdapter';
import { requestQueue, resolveQueueRoleVersion } from '@/services/requestQueue';

beforeEach(async () => {
  await durableStorageAdapter.removeItem('@mana/request_queue_v2');
  await durableStorageAdapter.removeItem('@mana/request_queue_seq_v2');
});

describe('requestQueue context eviction and scoping (Finding 03)', () => {
  it('fails stale pending guard entries when role authorization changes mid-session', async () => {
    const guardIdentity = {
      userId: 12,
      communityId: 5,
      appId: 'gate',
      roleVersion: resolveQueueRoleVersion(['GUARD'], '2026-12-22T09:00:00'),
    };
    await requestQueue.enqueueGuardOperation(
      {
        type: 'GATE_VISITOR_CHECK_IN',
        passCode: 'MANA-9001',
        gate: 'North Gate',
        passNonce: 'nonce-1',
        localSeq: 1,
        deviceId: 'tab-1',
        deviceSignature: 'sig-1',
        occurredAt: '2026-12-22T09:05:00',
      },
      guardIdentity,
    );

    const evicted = await requestQueue.evictStaleForContext({
      userId: 12,
      activeCommunityId: 5,
      activeAppId: 'gate',
      currentRoleVersion: resolveQueueRoleVersion(['RESIDENT'], '2026-12-22T10:00:00'),
      allowedOperationTypes: new Set(['MARK_BILL_PAID']),
    });

    expect(evicted).toBe(1);
    const items = await requestQueue.getAll();
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe('FAILED');
    expect(items[0].lastError).toContain('authorization');
  });

  it('prunes non-gate pending mutations on logout without deleting unsent gate entries', async () => {
    await requestQueue.enqueueMarkBillPaid('bill-77', {
      userId: 12,
      communityId: 5,
      appId: 'gate',
    });
    await requestQueue.enqueueGuardOperation(
      {
        type: 'GATE_VISITOR_CHECK_IN',
        passCode: 'MANA-9002',
        gate: 'North Gate',
        passNonce: 'nonce-2',
        localSeq: 2,
        deviceId: 'tab-1',
        deviceSignature: 'sig-2',
        occurredAt: '2026-12-22T09:06:00',
      },
      { userId: 12, communityId: 5, appId: 'gate' },
    );

    const removed = await requestQueue.pruneNonGatePendingForUser(12, 'gate');
    expect(removed).toBe(1);
    const remaining = await requestQueue.getAll();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].operation.type).toBe('GATE_VISITOR_CHECK_IN');
  });
});
