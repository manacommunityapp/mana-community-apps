import { useState, useEffect, useCallback, useRef } from 'react';
import { sportsService } from '@/services/sportsService';

export type ScorerLeaseStatus = 'idle' | 'claiming' | 'active' | 'conflict' | 'unavailable';

const LEASE_HEARTBEAT_MS = 120_000;

export function classifyScorerLeaseError(err: any): {
  status: 'conflict' | 'unavailable';
  holder?: string;
  message: string;
} {
  const httpStatus = err?.response?.status ?? err?.statusCode ?? err?.status;
  const rawMessage = err?.response?.data?.message || err?.message;
  if (httpStatus === 409 || httpStatus === 423) {
    return {
      status: 'conflict',
      holder: err?.response?.data?.holderName || err?.response?.data?.currentHolder || undefined,
      message: rawMessage || 'Another scorer currently holds active control.',
    };
  }
  return {
    status: 'unavailable',
    holder: undefined,
    message: rawMessage || 'Scorer lease unavailable. Retry claiming an active lease before scoring.',
  };
}

export function isScorerLeaseReady(
  leaseStatus: ScorerLeaseStatus,
  fencingToken: number | undefined,
): boolean {
  return leaseStatus === 'active' && typeof fencingToken === 'number';
}

interface UseScorerLeaseOptions {
  matchId: number;
  enabled: boolean;
}

export function useScorerLease({ matchId, enabled }: UseScorerLeaseOptions) {
  const [leaseStatus, setLeaseStatus] = useState<ScorerLeaseStatus>('idle');
  const [fencingToken, setFencingToken] = useState<number | undefined>(undefined);
  const [expectedVersion, setExpectedVersion] = useState<number | undefined>(undefined);
  const [leaseHolder, setLeaseHolder] = useState<string | undefined>(undefined);
  const [leaseMessage, setLeaseMessage] = useState<string | undefined>(undefined);
  const mountedRef = useRef(true);
  const activeLeaseRef = useRef(false);
  const fencingTokenRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncFromState = useCallback((payload: any, fromLeaseGrant = false) => {
    if (!payload || typeof payload !== 'object' || !mountedRef.current) return;
    const nextToken =
      typeof payload.fencingToken === 'number'
        ? payload.fencingToken
        : typeof payload.scorerFencingToken === 'number'
          ? payload.scorerFencingToken
          : undefined;
    if (nextToken !== undefined && (fromLeaseGrant || activeLeaseRef.current)) {
      fencingTokenRef.current = nextToken;
      setFencingToken(nextToken);
    }
    const nextVersion =
      typeof payload.version === 'number'
        ? payload.version
        : typeof payload.expectedVersion === 'number'
          ? payload.expectedVersion
          : typeof payload.matchVersion === 'number'
            ? payload.matchVersion
            : undefined;
    if (nextVersion !== undefined) {
      setExpectedVersion(nextVersion);
    }
  }, []);

  const claimLease = useCallback(async (takeover = false): Promise<boolean> => {
    if (!matchId || !enabled) return false;
    setLeaseStatus('claiming');
    setLeaseMessage(undefined);

    try {
      const [leaseRes, liveState] = await Promise.all([
        sportsService.claimScorerLease(matchId, takeover),
        sportsService.getLiveMatchState(matchId).catch(() => null),
      ]);
      if (!mountedRef.current) return false;
      activeLeaseRef.current = true;
      syncFromState(liveState, false);
      syncFromState(leaseRes, true);
      setLeaseHolder(leaseRes?.holderName || leaseRes?.scorerName || undefined);
      setLeaseStatus('active');
      return true;
    } catch (err: any) {
      if (!mountedRef.current) return false;
      activeLeaseRef.current = false;
      fencingTokenRef.current = undefined;
      setFencingToken(undefined);
      const classified = classifyScorerLeaseError(err);
      setLeaseStatus(classified.status);
      setLeaseHolder(classified.holder);
      setLeaseMessage(classified.message);
      return false;
    }
  }, [matchId, enabled, syncFromState]);

  const releaseLease = useCallback(async () => {
    if (!matchId || !activeLeaseRef.current) return;
    activeLeaseRef.current = false;
    const token = fencingTokenRef.current;
    fencingTokenRef.current = undefined;
    if (mountedRef.current) {
      setFencingToken(undefined);
      setLeaseStatus('idle');
    }
    try {
      await sportsService.releaseScorerLease(matchId, token);
    } catch {
      // Best-effort cleanup on screen exit; TTL on backend handles crashed sessions.
    }
  }, [matchId]);

  useEffect(() => {
    if (!enabled || !matchId) return;
    void claimLease(false);
    return () => {
      void releaseLease();
    };
  }, [enabled, matchId, claimLease, releaseLease]);

  useEffect(() => {
    if (!enabled || !matchId || leaseStatus !== 'active') return;
    const timer = setInterval(() => {
      void sportsService
        .heartbeatScorerLease(matchId, fencingTokenRef.current)
        .then((res) => {
          syncFromState(res, true);
        })
        .catch((err: any) => {
          if (!mountedRef.current) return;
          const status = err?.response?.status ?? err?.statusCode ?? err?.status;
          if (status === 409 || status === 423) {
            activeLeaseRef.current = false;
            fencingTokenRef.current = undefined;
            setFencingToken(undefined);
            setLeaseStatus('conflict');
            setLeaseMessage(err?.response?.data?.message || 'Scorer lease taken over by another user.');
          } else if (status === 401 || status === 403 || status === 404 || status === 405 || status === 501) {
            activeLeaseRef.current = false;
            fencingTokenRef.current = undefined;
            setFencingToken(undefined);
            setLeaseStatus('unavailable');
            setLeaseMessage(err?.response?.data?.message || err?.message || 'Scorer lease expired or unavailable.');
          }
        });
    }, LEASE_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [enabled, matchId, leaseStatus, syncFromState]);

  return {
    leaseStatus,
    fencingToken,
    expectedVersion,
    leaseHolder,
    leaseMessage,
    claimLease,
    releaseLease,
    syncFromState,
  };
}
