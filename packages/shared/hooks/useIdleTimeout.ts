import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useRouter } from 'expo-router';
import { appLockService } from '@/services/appLockService';
import { tokenStore } from '@/services/apiClient';

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_GUARD_OFFLINE_SESSION_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface IdleTimeoutOptions {
  /** Lock locally on idle instead of wiping tokens, when a local unlock method is configured. */
  preferLock?: boolean;
  userId?: number | string | null;
  onLock?: () => Promise<void> | void;
}

export async function resolveIdleAction(options: {
  preferLock: boolean;
  userId?: number | string | null;
  nowMs?: number;
}): Promise<'lock' | 'logout'> {
  if (!options.preferLock) return 'logout';

  const nowMs = options.nowMs ?? Date.now();
  const lastOnlineAuthAt = await tokenStore.getLastOnlineAuthAt().catch(() => null);
  if (lastOnlineAuthAt != null && nowMs - lastOnlineAuthAt >= MAX_GUARD_OFFLINE_SESSION_MS) {
    return 'logout';
  }

  const hasLocalUnlock = await appLockService.hasLocalUnlockMethod(options.userId).catch(() => false);
  return hasLocalUnlock ? 'lock' : 'logout';
}

export function useIdleTimeout(
  isAuthenticated: boolean,
  logout: () => Promise<void>,
  options: IdleTimeoutOptions = {},
) {
  const router = useRouter();
  const backgroundedAt = useRef<number | null>(null);
  const preferLock = Boolean(options.preferLock && options.onLock);
  const userId = options.userId;
  const onLock = options.onLock;

  useEffect(() => {
    if (!isAuthenticated) {
      backgroundedAt.current = null;
      return;
    }

    let cancelled = false;

    const enforceIdleAction = async () => {
      const action = await resolveIdleAction({ preferLock, userId });
      if (cancelled) return;
      if (action === 'lock' && onLock) {
        await appLockService.setSessionLocked(true);
        await onLock();
      } else {
        await logout();
        router.replace('/auth/login');
      }
    };

    const checkPersistedIdle = async () => {
      const alreadyLocked = await appLockService.isSessionLocked();
      if (cancelled) return;
      if (alreadyLocked) {
        await enforceIdleAction();
        return;
      }

      const persistedBg = await appLockService.getIdleBackgroundedAt();
      if (cancelled || persistedBg == null) return;
      await appLockService.setIdleBackgroundedAt(null);
      if (Date.now() - persistedBg >= IDLE_TIMEOUT_MS) {
        await enforceIdleAction();
      }
    };

    void checkPersistedIdle();

    const handleStateChange = async (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (backgroundedAt.current === null) {
          const now = Date.now();
          backgroundedAt.current = now;
          await appLockService.setIdleBackgroundedAt(now);
        }
      } else if (nextState === 'active') {
        const startedAt = backgroundedAt.current ?? await appLockService.getIdleBackgroundedAt();
        backgroundedAt.current = null;
        await appLockService.setIdleBackgroundedAt(null);
        if (startedAt !== null && Date.now() - startedAt >= IDLE_TIMEOUT_MS) {
          await enforceIdleAction();
        }
      }
    };

    const sub = AppState.addEventListener('change', handleStateChange);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [isAuthenticated, logout, router, preferLock, userId, onLock]);
}
