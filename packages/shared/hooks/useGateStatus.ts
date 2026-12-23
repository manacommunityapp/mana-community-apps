import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { backgroundSync } from '@/services/backgroundSync';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import { offlineSyncService } from '@/services/offlineSyncService';
import { requestQueue, type QueuedRequest } from '@/services/requestQueue';

export interface GateStatus {
  /** The network is up and the last roster refresh reached the server. */
  online: boolean;
  /** An admin has blocked this tablet. */
  blocked: boolean;
  /** A new tablet waiting for an admin to approve it, with the code the admin sees. */
  pending: boolean;
  pendingDeviceId: string | null;
  /** This guard's entries and exits the server does not have yet. */
  waiting: number;
  /** The same for other guards, whose entries send only after they sign in on this tablet. */
  waitingForOthers: number;
  needsReview: number;
  /** When the pass list was saved. Null if there is no usable one. */
  listSavedAt: number | null;
  listExpired: boolean;
}

async function readGateStatus(): Promise<GateStatus> {
  const user = useAuth.getState().user;
  const communityId = user?.communityId ?? null;
  const [queue, roster] = await Promise.all([
    requestQueue.getAll(),
    offlineGateEngine.getTrustedRoster(communityId),
  ]);
  const gateEntries = queue.filter((item) => item.operation.type.startsWith('GATE_'));
  const unsent = gateEntries.filter((item) => item.status !== 'CONFLICT' && item.status !== 'FAILED');
  const isMine = (item: QueuedRequest) =>
    item.identity.userId === Number(user?.id) && item.identity.communityId === communityId;
  const waiting = unsent.filter(isMine).length;
  const bundle = 'bundle' in roster ? roster.bundle : null;

  return {
    online: offlineSyncService.isOnline && offlineGateEngine.serverReachable,
    blocked: offlineGateEngine.blocked,
    pending: offlineGateEngine.pending,
    pendingDeviceId: offlineGateEngine.pendingDeviceId,
    waiting,
    waitingForOthers: unsent.length - waiting,
    needsReview: gateEntries.length - unsent.length,
    listSavedAt: bundle?.localSyncedAtMs ?? null,
    listExpired: bundle != null && offlineGateEngine.adjustedNowMs(bundle) > bundle.expiresAtEpochMs,
  };
}

/** Whether this tablet can work offline right now, kept up to date. Null while loading. */
export function useGateStatus(): { status: GateStatus | null; syncing: boolean; syncNow: () => Promise<void> } {
  const userId = useAuth((s) => s.user?.id);
  const [status, setStatus] = useState<GateStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    const update = () => {
      readGateStatus().then((next) => { if (active) setStatus(next); }).catch(() => undefined);
    };
    update();
    const stopNet = offlineSyncService.onStatusChange(update);
    const stopRoster = offlineGateEngine.onRosterChange(update);
    const stopQueue = requestQueue.subscribe(update);
    // Keeps the age of the pass list current.
    const timer = setInterval(update, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
      stopNet();
      stopRoster();
      stopQueue();
    };
  }, [userId]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    await Promise.allSettled([backgroundSync.run(), offlineGateEngine.registerAndRefreshRoster()]);
    setSyncing(false);
  }, []);

  return { status, syncing, syncNow };
}
