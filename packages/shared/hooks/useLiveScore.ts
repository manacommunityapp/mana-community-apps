import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { sportsService } from '@/services/sportsService';
import { websocketManager } from '@/services/websocketManager';
import { isCricketSport } from '@/constants/sports';
import { secureLog } from '@/security';
import type { MatchDto, MatchEventDto } from '@/types/api';

export interface LiveScoreContextMeta {
  strikerName?: string;
  nonStrikerName?: string;
  bowlerName?: string;
  runRate?: string;
  target?: number;
  thisOver?: string[];
  currentInnings?: number;
}

interface UseLiveScoreReturn {
  match:        MatchDto | null;
  events:       MatchEventDto[];
  liveMeta:     LiveScoreContextMeta | null;
  isLoading:    boolean;
  connected:    boolean;
  matchEnded:   boolean;
  refetch:      () => Promise<void>;
}

let Notifications: typeof import('expo-notifications') | null = null;
try {
  if (Platform.OS !== 'web') {
    Notifications = require('expo-notifications');
  }
} catch {}

function notifyMatchEnded(match: MatchDto, homeScore?: number, awayScore?: number) {
  if (Platform.OS === 'web' || !Notifications || typeof Notifications.scheduleNotificationAsync !== 'function') return;
  try {
    const h = homeScore ?? match.homeScore ?? 0;
    const a = awayScore ?? match.awayScore ?? 0;
    Notifications.scheduleNotificationAsync({
      content: {
        title: `🏆 ${match.homeTeamName} vs ${match.awayTeamName} - Full Time`,
        body: `Final Result: ${match.homeTeamName} ${h} - ${a} ${match.awayTeamName}`,
        data: { type: 'SPORTS_RESULT', matchId: match.id },
        sound: 'default',
      },
      trigger: null,
    });
  } catch {
    // Non-fatal if local notification cannot be scheduled
  }
}

function appendUniqueEvent(prev: MatchEventDto[], nextEv: MatchEventDto): MatchEventDto[] {
  if (prev.some((e) => e.id === nextEv.id && e.description === nextEv.description && e.over === nextEv.over)) {
    return prev;
  }
  return [...prev, nextEv];
}

export function useLiveScore(matchId: number): UseLiveScoreReturn {
  const [match,      setMatch]      = useState<MatchDto | null>(null);
  const [events,     setEvents]     = useState<MatchEventDto[]>([]);
  const [liveMeta,   setLiveMeta]   = useState<LiveScoreContextMeta | null>(null);
  const [isLoading,  setIsLoading]  = useState(true);
  const [connected,  setConnected]  = useState(websocketManager.isConnected);
  const [matchEnded, setMatchEnded] = useState(false);

  const lastSequenceRef = useRef<number>(0);
  const isMountedRef = useRef(true);

  const fetchMatch = useCallback(async () => {
    try {
      const [m, ev] = await Promise.all([
        sportsService.getMatch(matchId),
        sportsService.getMatchEvents(matchId),
      ]);
      if (!isMountedRef.current) return;
      setMatch(m);
      setEvents(ev);
      setMatchEnded(m.status === 'COMPLETED' || m.status === 'CANCELLED');

      if (m && isCricketSport(m.sport, m.rawSportName) && m.status !== 'SCHEDULED') {
        const liveState = await sportsService.getLiveMatchState(matchId).catch(() => null);
        if (!isMountedRef.current || !liveState) return;
        const activeInn =
          liveState.currentInnings === 2 && liveState.innings2
            ? liveState.innings2
            : liveState.innings1;
        setLiveMeta({
          strikerName: liveState.batsmanOnStrikeName || undefined,
          nonStrikerName: liveState.batsmanNonStrikeName || undefined,
          bowlerName: liveState.currentBowlerName || undefined,
          runRate: activeInn?.runRate || undefined,
          target: liveState.target ?? undefined,
          thisOver: Array.isArray(activeInn?.thisOver) ? activeInn.thisOver : undefined,
          currentInnings: liveState.currentInnings ?? undefined,
        });
      }
    } catch (err) {
      secureLog.error('[LiveScore] Load failed', err);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [matchId]);

  // Load initial match data
  useEffect(() => {
    isMountedRef.current = true;
    fetchMatch();
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchMatch]);

  // Re-fetch on returning to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (status === 'active') {
        fetchMatch();
      }
    });
    return () => sub.remove();
  }, [fetchMatch]);

  const handleLiveEvent = useCallback((ev: any) => {
    if (!ev || !isMountedRef.current) return;

    // Sequence ordering & deduplication
    if (typeof ev.sequence === 'number') {
      if (ev.sequence <= lastSequenceRef.current) {
        return; // Stale or duplicate packet
      }
      if (lastSequenceRef.current > 0 && ev.sequence > lastSequenceRef.current + 1) {
        // Gap detected — replay missed outbox events first, then refresh snapshot
        void sportsService.getMissedEvents(matchId, lastSequenceRef.current)
          .catch(() => [])
          .finally(() => {
            if (isMountedRef.current) fetchMatch();
          });
      }
      lastSequenceRef.current = ev.sequence;
    }

    // 1. Cricket Snapshot (innings1 / innings2) OR SportsMatchDeltaEvent (ev.score + currentInnings)
    if (
      ev.innings1 !== undefined ||
      ev.innings2 !== undefined ||
      ev.currentInnings !== undefined ||
      ev.score !== undefined
    ) {
      setMatch((prev) => {
        if (!prev) return prev;
        const inn1 = ev.innings1;
        const inn2 = ev.innings2;
        const summary = ev.score;
        const status = ev.matchStatus || ev.status || prev.status;
        const isInn2 = ev.currentInnings === 2;

        const homeScore = inn1
          ? inn1.totalRuns
          : (!isInn2 && typeof summary?.runs === 'number' ? summary.runs : prev.homeScore);
        const homeWickets = inn1
          ? inn1.totalWickets
          : (!isInn2 && typeof summary?.wickets === 'number' ? summary.wickets : prev.homeWickets);
        const homeOvers = inn1
          ? inn1.totalOvers
          : (!isInn2 && summary?.overs != null ? summary.overs : prev.homeOvers);

        const awayScore = inn2
          ? inn2.totalRuns
          : (isInn2 && typeof summary?.runs === 'number' ? summary.runs : prev.awayScore);
        const awayWickets = inn2
          ? inn2.totalWickets
          : (isInn2 && typeof summary?.wickets === 'number' ? summary.wickets : prev.awayWickets);
        const awayOvers = inn2
          ? inn2.totalOvers
          : (isInn2 && summary?.overs != null ? summary.overs : prev.awayOvers);

        const dispHome = inn1
          ? `${inn1.totalRuns}/${inn1.totalWickets} (${inn1.totalOvers} ov)`
          : (summary?.scoreTeamA ?? prev.homeScoreDisplay);
        const dispAway = inn2
          ? `${inn2.totalRuns}/${inn2.totalWickets} (${inn2.totalOvers} ov)`
          : (summary?.scoreTeamB ?? prev.awayScoreDisplay);

        const isDone = status === 'COMPLETED' || status === 'CANCELLED';
        if (isDone) setMatchEnded(true);

        return {
          ...prev,
          status,
          homeScore,
          homeWickets,
          homeOvers,
          awayScore,
          awayWickets,
          awayOvers,
          homeScoreDisplay: dispHome,
          awayScoreDisplay: dispAway,
        };
      });

      if (ev.striker || ev.nonStriker || ev.bowler || ev.score) {
        setLiveMeta((prev) => ({
          ...prev,
          strikerName: ev.striker?.playerName ?? prev?.strikerName,
          nonStrikerName: ev.nonStriker?.playerName ?? prev?.nonStrikerName,
          bowlerName: ev.bowler?.playerName ?? prev?.bowlerName,
          runRate: ev.score?.runRate ?? prev?.runRate,
          target: ev.score?.target ?? prev?.target,
          currentInnings: ev.currentInnings ?? prev?.currentInnings,
        }));
      }

      if (ev.lastBall || ev.recentBalls) {
        const ball = ev.lastBall;
        if (ball) {
          const newEv: MatchEventDto = {
            id: ball.deliveryNumber ?? Date.now(),
            matchId,
            type: ball.isWicket ? 'WICKET' : 'COMMENTARY',
            minute: ball.overNumber ?? 0,
            over: ball.overNumber !== undefined ? `${ball.overNumber}.${ball.ballNumber ?? 0}` : undefined,
            description: ball.commentary || `${ball.runsScored ?? 0} runs scored`,
            timestamp: new Date().toISOString(),
          };
          setEvents((prev) => appendUniqueEvent(prev, newEv));
        }
      }
      return;
    }

    // 2. Legacy / Generic Event Envelope
    if (ev.type) {
      switch (ev.type) {
        case 'SCORE_UPDATE':
        case 'MATCH_STARTED':
          setMatch((prev) => prev ? {
            ...prev,
            homeScore:      ev.homeScore      ?? prev.homeScore,
            awayScore:      ev.awayScore      ?? prev.awayScore,
            status:         ev.status         ?? prev.status,
            currentPeriod:  ev.currentPeriod  ?? prev.currentPeriod,
            elapsedMinutes: ev.elapsedMinutes ?? prev.elapsedMinutes,
            homeSetsWon:    ev.homeSetsWon    ?? prev.homeSetsWon,
            awaySetsWon:    ev.awaySetsWon    ?? prev.awaySetsWon,
            homeOvers:      ev.homeOvers      ?? prev.homeOvers,
            homeWickets:    ev.homeWickets    ?? prev.homeWickets,
            awayOvers:      ev.awayOvers      ?? prev.awayOvers,
            awayWickets:    ev.awayWickets    ?? prev.awayWickets,
          } : prev);
          if (ev.event) setEvents((prev) => appendUniqueEvent(prev, ev.event!));
          break;

        case 'MATCH_EVENT':
          if (ev.event) setEvents((prev) => appendUniqueEvent(prev, ev.event!));
          if (ev.homeScore !== undefined || ev.awayScore !== undefined) {
            setMatch((prev) => prev ? {
              ...prev,
              homeScore:   ev.homeScore   ?? prev.homeScore,
              awayScore:   ev.awayScore   ?? prev.awayScore,
              homeOvers:   ev.homeOvers   ?? prev.homeOvers,
              homeWickets: ev.homeWickets ?? prev.homeWickets,
              awayOvers:   ev.awayOvers   ?? prev.awayOvers,
              awayWickets: ev.awayWickets ?? prev.awayWickets,
            } : prev);
          }
          break;

        case 'MATCH_ENDED':
          setMatch((prev) => {
            if (!prev) return null;
            const updated = {
              ...prev,
              status:    'COMPLETED' as const,
              homeScore: ev.homeScore ?? prev.homeScore,
              awayScore: ev.awayScore ?? prev.awayScore,
            };
            notifyMatchEnded(updated, ev.homeScore, ev.awayScore);
            return updated;
          });
          setMatchEnded(true);
          if (ev.event) setEvents((prev) => appendUniqueEvent(prev, ev.event!));
          break;
      }
      return;
    }

    // 3. SportsGenericMatchStateResponse (from /topic/match/{id}/generic-state & /state)
    if (
      ev.homeScore !== undefined ||
      ev.awayScore !== undefined ||
      ev.scoreTeamA !== undefined ||
      ev.scoreTeamB !== undefined ||
      ev.status !== undefined
    ) {
      setMatch((prev) => prev ? {
        ...prev,
        homeScore:      ev.homeScore      ?? ev.scoreTeamA    ?? prev.homeScore,
        awayScore:      ev.awayScore      ?? ev.scoreTeamB    ?? prev.awayScore,
        status:         ev.status         ?? prev.status,
        currentPeriod:  ev.currentPeriod != null ? `Period ${ev.currentPeriod}` : prev.currentPeriod,
        elapsedMinutes: ev.elapsedMinutes ?? prev.elapsedMinutes,
        homeSetsWon:    ev.homeSetsWon    ?? ev.periodsWonA   ?? prev.homeSetsWon,
        awaySetsWon:    ev.awaySetsWon    ?? ev.periodsWonB   ?? prev.awaySetsWon,
        homeOvers:      ev.homeOvers      ?? prev.homeOvers,
        homeWickets:    ev.homeWickets    ?? prev.homeWickets,
        awayOvers:      ev.awayOvers      ?? prev.awayOvers,
        awayWickets:    ev.awayWickets    ?? prev.awayWickets,
      } : prev);
      if (Array.isArray(ev.recentEvents) && ev.recentEvents.length > 0) {
        const mapped = ev.recentEvents.map((ge: any, idx: number): MatchEventDto => ({
          id: Number(ge.id ?? idx + 1),
          matchId,
          type: (ge.eventType || 'POINT') as MatchEventDto['type'],
          teamName: ge.teamName,
          playerName: ge.playerName,
          description: ge.description || `${ge.eventType || 'Score'} (${ge.pointsAwarded ?? 0} pt)`,
          minute: ge.matchMinute ?? undefined,
          timestamp: ge.timestamp || new Date().toISOString(),
        }));
        setEvents(mapped);
      }
      if (ev.status === 'COMPLETED' || ev.status === 'CANCELLED') {
        setMatchEnded(true);
      }
    }
  }, [fetchMatch, matchId]);

  // STOMP subscription via shared singleton WebSocketManager
  useEffect(() => {
    setConnected(websocketManager.isConnected);

    const unsubConnect = websocketManager.onConnect(() => {
      if (isMountedRef.current) {
        setConnected(true);
        fetchMatch();
      }
    });

    const unsubDisconnect = websocketManager.onDisconnect(() => {
      if (isMountedRef.current) {
        setConnected(false);
      }
    });

    const unsubLive = websocketManager.subscribe(`/topic/matches/${matchId}/live`, handleLiveEvent);
    const unsubState = websocketManager.subscribe(`/topic/match/${matchId}/state`, handleLiveEvent);
    const unsubGenericState = websocketManager.subscribe(`/topic/match/${matchId}/generic-state`, handleLiveEvent);

    return () => {
      unsubConnect();
      unsubDisconnect();
      unsubLive();
      unsubState();
      unsubGenericState();
    };
  }, [matchId, handleLiveEvent, fetchMatch]);

  return { match, events, liveMeta, isLoading, connected, matchEnded, refetch: fetchMatch };
}
