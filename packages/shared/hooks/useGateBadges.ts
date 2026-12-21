import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { loadGateVisitors } from '@/services/gateVisitors';
import { guardService } from '@/services/guardService';
import { offlineSyncService } from '@/services/offlineSyncService';

const REFRESH_MS = 60_000;

export interface GateBadges {
  /** Visitors expected or approved and not yet at the gate. */
  expected?: number;
  /** Incidents not yet resolved. */
  openIncidents?: number;
}

/**
 * The real counts behind the guard's tab badges, refreshed every minute and when
 * the app comes back. A count that could not be loaded stays unknown, so no badge
 * is shown rather than a made-up one.
 */
export function useGateBadges(): GateBadges {
  const communityId = useAuth((s) => s.user?.communityId);
  const [badges, setBadges] = useState<GateBadges>({});

  const refresh = useCallback(async () => {
    const [visitors, incidents] = await Promise.allSettled([
      communityId ? loadGateVisitors(communityId, offlineSyncService.isOnline) : Promise.reject(new Error('no community')),
      guardService.getIncidents(),
    ]);
    setBadges({
      expected: visitors.status === 'fulfilled'
        ? visitors.value.visitors.filter((v) => v.status === 'EXPECTED' || v.status === 'APPROVED').length
        : undefined,
      openIncidents: incidents.status === 'fulfilled'
        ? incidents.value.filter((i) => i.status !== 'RESOLVED').length
        : undefined,
    });
  }, [communityId]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [refresh]);

  return badges;
}
