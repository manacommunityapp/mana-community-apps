import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { getGateTablet, type GateTablet } from '@/services/gateIdentity';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import { offlineSyncService } from '@/services/offlineSyncService';

/** Well inside the roster's four-hour life, so a tablet left on one screen is always ready to go offline. */
const ROSTER_REFRESH_MS = 10 * 60_000;

/**
 * Registers the tablet when the guard portal opens, then keeps its gate and pass
 * list fresh: every few minutes, on reconnecting, and on returning to the foreground.
 */
export function useGateTabletRegistration(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => void offlineGateEngine.registerAndRefreshRoster().catch(() => undefined);
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const stopNet = offlineSyncService.onStatusChange((online) => { if (online) refresh(); });
    const timer = setInterval(refresh, ROSTER_REFRESH_MS);
    return () => {
      subscription.remove();
      stopNet();
      clearInterval(timer);
    };
  }, [enabled]);
}

/** This tablet's gate, re-read whenever the screen gains focus. Null while loading. */
export function useGateTablet(): GateTablet | null {
  const communityId = useAuth((s) => s.user?.communityId);
  const [tablet, setTablet] = useState<GateTablet | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = () => getGateTablet(communityId).then((next) => { if (active) setTablet(next); }).catch(() => undefined);
    void load();
    const unsubscribe = offlineGateEngine.onRosterChange(load);
    return () => { active = false; unsubscribe(); };
  }, [communityId]));

  return tablet;
}
