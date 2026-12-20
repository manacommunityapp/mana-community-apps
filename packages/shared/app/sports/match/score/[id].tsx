import { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, TextInput, Switch,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { sportsService } from '@/services/sportsService';
import { useLiveScore } from '@/hooks/useLiveScore';
import { useAuth } from '@/hooks/useAuth';
import { useScorerLease } from '@/hooks/useScorerLease';
import { useAppBack } from '@/hooks/useAppBack';
import { COLORS, RADIUS, SHADOWS } from '@/constants/config';
import {
  SPORT_EMOJI,
  isCricketSport,
  isSetBasedSport,
  isRaceSport as checkIsRaceSport,
  buildUnifiedGenericScorePayload,
} from '@/constants/sports';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';
import {
  SUNLIGHT_HIGH_CONTRAST_PALETTE,
  MIN_TOUCH_TARGET_DP,
} from '@/utils/accessibilityAndPermissions';

export default function MatchLiveScoringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = Number(id);
  const router = useRouter();
  const auth = useAuth();

  const { goBack } = useAppBack({
    fallbackRoute: matchId ? `/sports/match/${matchId}` : '/sports/matches',
  });

  const { match, liveMeta, isLoading, connected, refetch } = useLiveScore(matchId);

  const [sunlightMode, setSunlightMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [innings, setInnings] = useState(1);
  const [periodNumber, setPeriodNumber] = useState(1);
  const [periodScoreA, setPeriodScoreA] = useState('');
  const [periodScoreB, setPeriodScoreB] = useState('');
  const [showPeriodScoreBox, setShowPeriodScoreBox] = useState(false);
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showPlayerIds, setShowPlayerIds] = useState(false);
  const [activePlayerField, setActivePlayerField] = useState<'batsman' | 'nonStriker' | 'bowler'>('batsman');
  const [batsmanIdInput, setBatsmanIdInput] = useState('');
  const [nonStrikerIdInput, setNonStrikerIdInput] = useState('');
  const [bowlerIdInput, setBowlerIdInput] = useState('');
  const [dismissedPlayerIdInput, setDismissedPlayerIdInput] = useState('');
  const [fielderIdInput, setFielderIdInput] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customPlayer, setCustomPlayer] = useState('');
  const [eventMinute, setEventMinute] = useState('');

  const canScore = canScoreSportsMatch(auth);
  const isDone = match?.status === 'COMPLETED' || match?.status === 'CANCELLED';

  const {
    leaseStatus,
    fencingToken,
    expectedVersion,
    leaseHolder,
    leaseMessage,
    claimLease,
    syncFromState,
  } = useScorerLease({
    matchId,
    enabled: canScore && Boolean(match) && !isDone,
  });

  const sport = match?.sport || 'CRICKET';
  const isCricket = isCricketSport(match?.sport, match?.rawSportName);
  const isSetBased = isSetBasedSport(sport);
  const isRaceSport = checkIsRaceSport(sport);
  const isFootball = sport === 'FOOTBALL';
  const genericScoreLabel = isFootball ? 'Goal' : sport === 'BASKETBALL' ? 'Point' : 'Score';
  const genericScoreEmoji = isFootball ? '⚽' : sport === 'BASKETBALL' ? '🏀' : '🎯';
  const scoringLocked = loading || !canScore || leaseStatus !== 'active' || fencingToken == null;

  const { data: participants = [] } = useQuery({
    queryKey: ['match-participants', matchId],
    queryFn: () => sportsService.getMatchParticipants(matchId),
    enabled: Boolean(matchId) && isCricket && !isDone,
  });

  const syncLatestMatchVersion = async () => {
    try {
      const latest = isCricket
        ? await sportsService.getLiveMatchState(matchId)
        : await sportsService.getGenericMatchState(matchId);
      syncFromState(latest);
    } catch {
      // Fallback sync failure is tolerated; next claim/score will refresh
    }
  };

  const ensureScorerReady = (showAlert = false): boolean => {
    if (!canScore) {
      if (showAlert) {
        Alert.alert('Permission Denied', 'Only sports admins, community admins, or referees can record match scores.');
      }
      return false;
    }
    if (leaseStatus === 'conflict') {
      if (showAlert) {
        Alert.alert('Scorer Lease Conflict', 'Another scorer currently holds control. Tap Take Over first.');
      }
      return false;
    }
    if (leaseStatus !== 'active' || fencingToken == null) {
      if (showAlert) {
        Alert.alert(
          'Scorer Lease Required',
          leaseMessage || 'An active scorer lease is required before recording or modifying scores.',
        );
      }
      return false;
    }
    return true;
  };

  const parseOptionalId = (val: string): number | undefined => {
    const n = Number(val.trim());
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  // Active theme palette based on sunlight mode
  const palette = useMemo(() => {
    if (sunlightMode) {
      return {
        bg: SUNLIGHT_HIGH_CONTRAST_PALETTE.background,
        card: SUNLIGHT_HIGH_CONTRAST_PALETTE.surface,
        text: SUNLIGHT_HIGH_CONTRAST_PALETTE.textPrimary,
        accent: SUNLIGHT_HIGH_CONTRAST_PALETTE.accent,
        border: '#000000',
        subtext: '#1E293B',
      };
    }
    return {
      bg: COLORS.background,
      card: COLORS.surface,
      text: COLORS.text,
      accent: COLORS.primary,
      border: COLORS.border,
      subtext: COLORS.textMuted,
    };
  }, [sunlightMode]);

  // ── Match Lifecycle Handlers ────────────────────────────────────
  const handleStartMatch = async () => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      await sportsService.updateMatchStatus(matchId, 'LIVE');
      await syncLatestMatchVersion();
      await refetch();
    } catch (err: any) {
      Alert.alert('Start Match Error', err?.response?.data?.message || err?.message || 'Failed to start match');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteMatch = () => {
    if (!ensureScorerReady(true)) return;
    Alert.alert(
      'Finish Match',
      'Are you sure you want to mark this match as Completed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete Match',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await sportsService.updateMatchStatus(matchId, 'COMPLETED');
              await refetch();
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to complete match');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // ── Cricket Scoring Handlers ────────────────────────────────────
  const handleRecordBall = async (runs: number, isBoundary = false, isSix = false) => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      const res = await sportsService.recordCricketBall(matchId, {
        matchId,
        inningsNumber: innings,
        runsScored: runs,
        isBoundary,
        isSix,
        batsmanId: parseOptionalId(batsmanIdInput),
        nonStrikerId: parseOptionalId(nonStrikerIdInput),
        bowlerId: parseOptionalId(bowlerIdInput),
        expectedVersion,
        fencingToken,
      });
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Scoring Error', err?.response?.data?.message || err?.message || 'Failed to record ball');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordExtra = async (type: string, runs = 1) => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      const res = await sportsService.recordCricketBall(matchId, {
        matchId,
        inningsNumber: innings,
        runsScored: 0,
        extrasType: type,
        extrasRuns: runs,
        batsmanId: parseOptionalId(batsmanIdInput),
        nonStrikerId: parseOptionalId(nonStrikerIdInput),
        bowlerId: parseOptionalId(bowlerIdInput),
        expectedVersion,
        fencingToken,
      });
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Scoring Error', err?.response?.data?.message || err?.message || 'Failed to record extra');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordWicket = async (dismissalType: string) => {
    if (!ensureScorerReady(true)) return;
    setShowWicketModal(false);
    setLoading(true);
    try {
      const res = await sportsService.recordCricketBall(matchId, {
        matchId,
        inningsNumber: innings,
        runsScored: 0,
        isWicket: true,
        dismissalType,
        batsmanId: parseOptionalId(batsmanIdInput),
        nonStrikerId: parseOptionalId(nonStrikerIdInput),
        bowlerId: parseOptionalId(bowlerIdInput),
        dismissedPlayerId: parseOptionalId(dismissedPlayerIdInput) ?? parseOptionalId(batsmanIdInput),
        fielderId: parseOptionalId(fielderIdInput),
        expectedVersion,
        fencingToken,
      });
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Scoring Error', err?.response?.data?.message || err?.message || 'Failed to record wicket');
    } finally {
      setLoading(false);
    }
  };

  const handleUndoCricket = async () => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      const res = await sportsService.undoCricketBall(matchId, innings, { expectedVersion, fencingToken });
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Undo Error', err?.response?.data?.message || err?.message || 'Failed to undo ball');
    } finally {
      setLoading(false);
    }
  };

  // ── Set-based Scoring Handlers ──────────────────────────────────
  const handleSetPoint = async (team: 'A' | 'B') => {
    if (!ensureScorerReady(true) || !match) return;
    setLoading(true);
    try {
      const res = await sportsService.recordGenericScore(
        buildUnifiedGenericScorePayload({
          matchId,
          teamSide: team,
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          eventType: 'POINT',
          points: 1,
          periodNumber,
          expectedVersion,
          fencingToken,
        }),
      );
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Scoring Error', err?.response?.data?.message || err?.message || 'Failed to record point');
    } finally {
      setLoading(false);
    }
  };

  const handleSetWin = async (team: 'A' | 'B') => {
    if (!ensureScorerReady(true) || !match) return;
    const teamLabel = team === 'A' ? match.homeTeamName : match.awayTeamName;
    Alert.alert(
      'Confirm Set Win',
      `Record set win for ${teamLabel}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setLoading(true);
            try {
              const res = await sportsService.recordGenericScore(
                buildUnifiedGenericScorePayload({
                  matchId,
                  teamSide: team,
                  homeTeamId: match.homeTeamId,
                  awayTeamId: match.awayTeamId,
                  eventType: 'SET_WON',
                  points: 1,
                  periodNumber,
                  expectedVersion,
                  fencingToken,
                }),
              );
              syncFromState(res);
              refetch();
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to record set win');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // ── Generic (Football / Basketball) Handlers ─────────────────────
  const handleGenericGoal = async (team: 'A' | 'B', pts = 1) => {
    if (!ensureScorerReady(true) || !match) return;
    setLoading(true);
    try {
      const parsedMin = eventMinute ? Number(eventMinute) : undefined;
      const res = await sportsService.recordGenericScore(
        buildUnifiedGenericScorePayload({
          matchId,
          teamSide: team,
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          eventType: sport === 'FOOTBALL' ? 'GOAL' : 'POINT',
          points: pts,
          periodNumber,
          description: customDesc.trim() || undefined,
          playerName: customPlayer.trim() || undefined,
          minute: Number.isFinite(parsedMin) ? parsedMin : undefined,
          expectedVersion,
          fencingToken,
        }),
      );
      syncFromState(res);
      setCustomPlayer('');
      setCustomDesc('');
      refetch();
    } catch (err: any) {
      Alert.alert('Scoring Error', err?.response?.data?.message || err?.message || 'Failed to record score');
    } finally {
      setLoading(false);
    }
  };

  const handleCardEvent = async (team: 'A' | 'B', cardColor: 'YELLOW' | 'RED') => {
    if (!ensureScorerReady(true) || !match) return;
    setLoading(true);
    try {
      const parsedMin = eventMinute ? Number(eventMinute) : undefined;
      const res = await sportsService.recordGenericScore(
        buildUnifiedGenericScorePayload({
          matchId,
          teamSide: team,
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          eventType: 'CARD',
          points: 0,
          periodNumber,
          description: [cardColor + ' CARD', customDesc.trim()].filter(Boolean).join(' · '),
          playerName: customPlayer.trim() || undefined,
          minute: Number.isFinite(parsedMin) ? parsedMin : undefined,
          expectedVersion,
          fencingToken,
        }),
      );
      syncFromState(res);
      setCustomPlayer('');
      setCustomDesc('');
      refetch();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to record card');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickMatchEvent = async (eventType: string, defaultDesc: string) => {
    if (!ensureScorerReady(true) || !match) return;
    setLoading(true);
    try {
      const parsedMin = eventMinute ? Number(eventMinute) : undefined;
      const res = await sportsService.recordGenericScore(
        buildUnifiedGenericScorePayload({
          matchId,
          teamSide: 'A',
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          eventType,
          points: 0,
          periodNumber,
          description: customDesc.trim() || defaultDesc,
          playerName: customPlayer.trim() || undefined,
          minute: Number.isFinite(parsedMin) ? parsedMin : undefined,
          expectedVersion,
          fencingToken,
        }),
      );
      syncFromState(res);
      setCustomPlayer('');
      setCustomDesc('');
      refetch();
    } catch (err: any) {
      Alert.alert('Event Error', err?.response?.data?.message || err?.message || 'Failed to record event');
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePeriod = async () => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      await sportsService.completeGenericPeriod(matchId, periodNumber, { expectedVersion, fencingToken });
      setPeriodNumber((p) => p + 1);
      await syncLatestMatchVersion();
      refetch();
    } catch (err: any) {
      Alert.alert('Period Error', err?.response?.data?.message || err?.message || 'Failed to complete period');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePeriodScore = async () => {
    if (!ensureScorerReady(true)) return;
    const scoreA = Number(periodScoreA);
    const scoreB = Number(periodScoreB);
    if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB) || periodScoreA.trim() === '' || periodScoreB.trim() === '') {
      Alert.alert('Validation', 'Enter valid numeric scores for both teams.');
      return;
    }
    setLoading(true);
    try {
      const res = await sportsService.recordPeriodScore(matchId, periodNumber, scoreA, scoreB, {
        expectedVersion,
        fencingToken,
      });
      syncFromState(res);
      if (res?.matchVersion == null) {
        await syncLatestMatchVersion();
      }
      setPeriodScoreA('');
      setPeriodScoreB('');
      setShowPeriodScoreBox(false);
      refetch();
    } catch (err: any) {
      Alert.alert('Period Score Error', err?.response?.data?.message || err?.message || 'Failed to record period score');
    } finally {
      setLoading(false);
    }
  };

  const handleGenericUndo = async () => {
    if (!ensureScorerReady(true)) return;
    setLoading(true);
    try {
      const res = await sportsService.undoGenericScore(matchId, { expectedVersion, fencingToken });
      syncFromState(res);
      refetch();
    } catch (err: any) {
      Alert.alert('Undo Error', err?.response?.data?.message || err?.message || 'Failed to undo');
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bg }]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={[styles.loadingText, { color: palette.subtext }]}>Loading Match Live Scorer...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!match) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bg }]}>
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={40} color={palette.accent} />
          <Text style={[styles.loadingText, { color: palette.text }]}>Could not load match #{matchId}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={styles.retryBtn} onPress={() => void refetch()}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: '#E2E8F0' }]}
              onPress={goBack}
            >
              <Text style={[styles.retryBtnText, { color: '#0F172A' }]}>Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isLive = match.status === 'LIVE';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backBtn}
          accessibilityLabel="Back to Match Details"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={palette.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {SPORT_EMOJI[sport] || '🏅'} {match.sport} Scorer
          </Text>
          <Text style={[styles.headerSubtitle, { color: palette.subtext }]}>
            Match #{matchId} · {connected ? '🟢 Live WS' : '🟡 Polling'}
          </Text>
        </View>

        {/* Sunlight High Contrast Mode Toggle */}
        <View style={styles.contrastToggleWrap}>
          <Ionicons name="sunny" size={16} color={sunlightMode ? '#F59E0B' : palette.subtext} />
          <Switch
            value={sunlightMode}
            onValueChange={setSunlightMode}
            trackColor={{ false: '#94A3B8', true: palette.accent }}
            thumbColor={sunlightMode ? '#FFFFFF' : '#F1F5F9'}
            accessibilityLabel="Sunlight High Contrast Mode"
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Permission Notice */}
        {!canScore && (
          <View style={styles.readOnlyBanner}>
            <Ionicons name="eye-outline" size={20} color="#B45309" />
            <Text style={styles.readOnlyText}>
              Referee Scoring View (Read-Only). You do not have referee or admin authorization to input match scores.
            </Text>
          </View>
        )}

        {/* Scorer Lease & Lifecycle Controls */}
        {canScore && !isDone && leaseStatus === 'conflict' && (
          <View style={styles.readOnlyBanner}>
            <Ionicons name="warning-outline" size={20} color="#B45309" />
            <Text style={styles.readOnlyText}>
              {leaseHolder ? `Scorer lease held by ${leaseHolder}.` : 'Another scorer holds active control.'}
            </Text>
            <TouchableOpacity
              disabled={loading}
              onPress={() => void claimLease(true)}
              style={styles.takeoverBtn}
            >
              <Text style={styles.takeoverBtnText}>Take Over</Text>
            </TouchableOpacity>
          </View>
        )}

        {canScore && !isDone && leaseStatus === 'unavailable' && (
          <View style={styles.readOnlyBanner}>
            <Ionicons name="lock-closed-outline" size={20} color="#B45309" />
            <Text style={styles.readOnlyText}>
              {leaseMessage || 'Scorer lease unavailable. Scoring is locked until lease claim succeeds.'}
            </Text>
            <TouchableOpacity
              disabled={loading}
              onPress={() => void claimLease(false)}
              style={styles.takeoverBtn}
            >
              <Text style={styles.takeoverBtnText}>Retry Lease</Text>
            </TouchableOpacity>
          </View>
        )}

        {canScore && !isDone && (leaseStatus === 'claiming' || leaseStatus === 'idle') && (
          <View style={styles.readOnlyBanner}>
            <ActivityIndicator size="small" color="#B45309" />
            <Text style={styles.readOnlyText}>Claiming official scorer lease...</Text>
          </View>
        )}

        {canScore && !isDone && leaseStatus === 'active' && (
          <View style={styles.leaseActiveBanner}>
            <Ionicons name="shield-checkmark" size={16} color="#065F46" />
            <Text style={styles.leaseActiveText}>Official Scorer Lease Active</Text>
          </View>
        )}

        {canScore && !isDone && (
          <View style={styles.lifecycleRow}>
            {match.status === 'SCHEDULED' && (
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleStartMatch}
                style={[styles.startMatchBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="play-circle" size={18} color="#FFFFFF" />
                <Text style={styles.lifecycleBtnText}>Start Match (Go Live)</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              disabled={scoringLocked}
              onPress={handleCompleteMatch}
              style={[styles.endMatchBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
            >
              <Ionicons name="flag" size={18} color="#FFFFFF" />
              <Text style={styles.lifecycleBtnText}>End Match</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Live Score Overview Card */}
        <View style={[styles.scoreCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.scoreRow}>
            <View style={styles.teamColumn}>
              <Text style={[styles.teamName, { color: palette.text }]} numberOfLines={1}>
                {match.homeTeamEmoji || '🏏'} {match.homeTeamName}
              </Text>
              <Text style={[styles.scoreValue, { color: palette.text }]}>
                {match.homeScoreDisplay || `${match.homeScore ?? 0}${match.homeWickets != null ? '/' + match.homeWickets : ''}`}
              </Text>
              {match.homeOvers && <Text style={[styles.oversLabel, { color: palette.subtext }]}>({match.homeOvers} ov)</Text>}
            </View>

            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>{isLive ? 'LIVE' : match.status}</Text>
            </View>

            <View style={[styles.teamColumn, { alignItems: 'flex-end' }]}>
              <Text style={[styles.teamName, { color: palette.text }]} numberOfLines={1}>
                {match.awayTeamEmoji || '🏏'} {match.awayTeamName}
              </Text>
              <Text style={[styles.scoreValue, { color: palette.text }]}>
                {match.awayScoreDisplay || `${match.awayScore ?? 0}${match.awayWickets != null ? '/' + match.awayWickets : ''}`}
              </Text>
              {match.awayOvers && <Text style={[styles.oversLabel, { color: palette.subtext }]}>({match.awayOvers} ov)</Text>}
            </View>
          </View>

          {liveMeta && (liveMeta.strikerName || liveMeta.bowlerName || liveMeta.runRate || liveMeta.target || (liveMeta.thisOver?.length ?? 0) > 0) && (
            <View style={[styles.liveMetaBox, { borderColor: palette.border }]}>
              {(liveMeta.strikerName || liveMeta.nonStrikerName || liveMeta.bowlerName) && (
                <Text style={[styles.liveMetaText, { color: palette.text }]} numberOfLines={2}>
                  {liveMeta.strikerName ? `🏏 ${liveMeta.strikerName}*` : ''}
                  {liveMeta.nonStrikerName ? ` · ${liveMeta.nonStrikerName}` : ''}
                  {liveMeta.bowlerName ? `  |  ⚾ ${liveMeta.bowlerName}` : ''}
                </Text>
              )}
              <View style={styles.liveMetaChips}>
                {liveMeta.runRate ? <Text style={styles.liveMetaPill}>RR {liveMeta.runRate}</Text> : null}
                {liveMeta.target ? <Text style={styles.liveMetaPill}>Target {liveMeta.target}</Text> : null}
                {liveMeta.thisOver && liveMeta.thisOver.length > 0 ? (
                  <Text style={styles.liveMetaPill}>Over: {liveMeta.thisOver.join(' ')}</Text>
                ) : null}
              </View>
            </View>
          )}

          {isDone && (
            <View style={styles.completedBanner}>
              <Text style={styles.completedText}>🏆 Match Completed · Final Scorecards Locked</Text>
            </View>
          )}
        </View>

        {/* Cricket Ball-by-Ball Live Scoring Console */}
        {isCricket && !isDone && (
          <View style={[styles.consoleCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.consoleHeader}>
              <Text style={[styles.consoleTitle, { color: palette.text }]}>Innings {innings} Live Balls</Text>
              <View style={styles.inningsSelector}>
                <TouchableOpacity
                  onPress={() => setInnings(1)}
                  style={[styles.inningsTab, innings === 1 && { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.inningsTabText, innings === 1 && styles.inningsTabTextActive]}>Inn 1</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setInnings(2)}
                  style={[styles.inningsTab, innings === 2 && { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.inningsTabText, innings === 2 && styles.inningsTabTextActive]}>Inn 2</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Run Buttons (48dp Accessible Grid) */}
            <Text style={[styles.sectionSubtitle, { color: palette.subtext }]}>RUNS SCORED</Text>
            <View style={styles.runsGrid}>
              {[
                { label: '0', runs: 0 },
                { label: '1', runs: 1 },
                { label: '2', runs: 2 },
                { label: '3', runs: 3 },
                { label: '4 🏏', runs: 4, boundary: true },
                { label: '6 💥', runs: 6, boundary: true, six: true },
              ].map(({ label, runs, boundary, six }) => (
                <TouchableOpacity
                  key={label}
                  disabled={scoringLocked}
                  onPress={() => handleRecordBall(runs, boundary, six)}
                  style={[
                    styles.runBtn,
                    boundary && styles.boundaryBtn,
                    six && styles.sixBtn,
                    { minHeight: MIN_TOUCH_TARGET_DP, minWidth: MIN_TOUCH_TARGET_DP },
                  ]}
                >
                  <Text style={[styles.runBtnText, (boundary || six) && styles.runBtnTextSpecial]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Extras Buttons */}
            <Text style={[styles.sectionSubtitle, { color: palette.subtext, marginTop: 12 }]}>EXTRAS</Text>
            <View style={styles.extrasRow}>
              {[
                { label: 'Wide (+1)', type: 'WIDE' },
                { label: 'No Ball (+1)', type: 'NO_BALL' },
                { label: 'Bye (+1)', type: 'BYE' },
                { label: 'Leg Bye (+1)', type: 'LEG_BYE' },
              ].map(({ label, type }) => (
                <TouchableOpacity
                  key={type}
                  disabled={scoringLocked}
                  onPress={() => handleRecordExtra(type, 1)}
                  style={[styles.extraBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                >
                  <Text style={styles.extraBtnText}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Optional Batter / Bowler Player IDs */}
            <TouchableOpacity
              onPress={() => setShowPlayerIds((v) => !v)}
              style={styles.playerIdsToggle}
            >
              <Ionicons name={showPlayerIds ? 'chevron-up' : 'chevron-down'} size={15} color={palette.accent} />
              <Text style={[styles.playerIdsToggleText, { color: palette.accent }]}>
                {showPlayerIds ? 'Hide Player IDs' : 'Batter / Bowler IDs (Optional)'}
              </Text>
            </TouchableOpacity>

            {showPlayerIds && (
              <View style={styles.playerIdsCard}>
                {participants.length > 0 && (
                  <View style={{ gap: 6, marginBottom: 6 }}>
                    <View style={styles.participantRoleRow}>
                      {(
                        [
                          { key: 'batsman', label: 'Striker' },
                          { key: 'nonStriker', label: 'Non-Striker' },
                          { key: 'bowler', label: 'Bowler' },
                        ] as const
                      ).map((role) => (
                        <TouchableOpacity
                          key={role.key}
                          onPress={() => setActivePlayerField(role.key)}
                          style={[
                            styles.participantRolePill,
                            activePlayerField === role.key && { backgroundColor: palette.accent, borderColor: palette.accent },
                          ]}
                        >
                          <Text
                            style={[
                              styles.participantRoleText,
                              activePlayerField === role.key && { color: '#FFFFFF' },
                            ]}
                          >
                            Assign: {role.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.participantChipsScroll}>
                      {participants.map((p) => {
                        const idStr = String(p.playerId);
                        const selected =
                          (activePlayerField === 'batsman' && batsmanIdInput === idStr) ||
                          (activePlayerField === 'nonStriker' && nonStrikerIdInput === idStr) ||
                          (activePlayerField === 'bowler' && bowlerIdInput === idStr);
                        return (
                          <TouchableOpacity
                            key={p.playerId}
                            disabled={scoringLocked}
                            onPress={() => {
                              if (activePlayerField === 'batsman') setBatsmanIdInput(idStr);
                              else if (activePlayerField === 'nonStriker') setNonStrikerIdInput(idStr);
                              else setBowlerIdInput(idStr);
                            }}
                            style={[
                              styles.participantChip,
                              selected && { backgroundColor: palette.accent, borderColor: palette.accent },
                            ]}
                          >
                            <Text style={[styles.participantChipText, selected && { color: '#FFFFFF' }]} numberOfLines={1}>
                              {p.playerName}
                            </Text>
                            <Text style={[styles.participantChipSub, selected && { color: '#E2E8F0' }]} numberOfLines={1}>
                              #{p.playerId}{p.teamName ? ` · ${p.teamName}` : ''}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
                <View style={styles.eventMetaFields}>
                  <TextInput
                    style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                    value={batsmanIdInput}
                    onChangeText={setBatsmanIdInput}
                    placeholder="Striker ID"
                    placeholderTextColor={palette.subtext}
                    keyboardType="number-pad"
                    editable={canScore && !loading}
                  />
                  <TextInput
                    style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                    value={nonStrikerIdInput}
                    onChangeText={setNonStrikerIdInput}
                    placeholder="Non-striker ID"
                    placeholderTextColor={palette.subtext}
                    keyboardType="number-pad"
                    editable={canScore && !loading}
                  />
                  <TextInput
                    style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                    value={bowlerIdInput}
                    onChangeText={setBowlerIdInput}
                    placeholder="Bowler ID"
                    placeholderTextColor={palette.subtext}
                    keyboardType="number-pad"
                    editable={canScore && !loading}
                  />
                </View>
                <View style={styles.eventMetaFields}>
                  <TextInput
                    style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                    value={dismissedPlayerIdInput}
                    onChangeText={setDismissedPlayerIdInput}
                    placeholder="Dismissed ID (wicket)"
                    placeholderTextColor={palette.subtext}
                    keyboardType="number-pad"
                    editable={canScore && !loading}
                  />
                  <TextInput
                    style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                    value={fielderIdInput}
                    onChangeText={setFielderIdInput}
                    placeholder="Fielder ID (wicket)"
                    placeholderTextColor={palette.subtext}
                    keyboardType="number-pad"
                    editable={canScore && !loading}
                  />
                </View>
              </View>
            )}

            {/* Action Bar: Wicket & Undo */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={() => setShowWicketModal(true)}
                style={[styles.wicketTriggerBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="flag" size={18} color="#FFFFFF" />
                <Text style={styles.wicketTriggerText}>WICKET FALL</Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleUndoCricket}
                style={[styles.undoBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="arrow-undo" size={18} color={palette.text} />
                <Text style={[styles.undoBtnText, { color: palette.text }]}>Undo Ball</Text>
              </TouchableOpacity>
            </View>

            {/* Dismissal Selection Subpanel */}
            {showWicketModal && (
              <View style={styles.dismissalBox}>
                <Text style={styles.dismissalTitle}>Select Dismissal Type</Text>
                <View style={styles.dismissalWrap}>
                  {['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET'].map((d) => (
                    <TouchableOpacity
                      key={d}
                      disabled={loading}
                      onPress={() => handleRecordWicket(d)}
                      style={[styles.dismissalBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                    >
                      <Text style={styles.dismissalBtnText}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  onPress={() => setShowWicketModal(false)}
                  style={styles.cancelDismissalBtn}
                >
                  <Text style={styles.cancelDismissalText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Set-based (Badminton / TT / Tennis / Volleyball / Pickleball / Squash) Live Scoring Console */}
        {isSetBased && !isDone && (
          <View style={[styles.consoleCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.consoleHeader}>
              <Text style={[styles.consoleTitle, { color: palette.text }]}>Set {periodNumber} Scoring</Text>
              <View style={styles.inningsSelector}>
                {[1, 2, 3, 4, 5].map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPeriodNumber(p)}
                    style={[styles.inningsTab, periodNumber === p && { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.inningsTabText, periodNumber === p && styles.inningsTabTextActive]}>S{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.setPointsRow}>
              <View style={styles.setTeamBox}>
                <Text style={[styles.setTeamName, { color: palette.text }]} numberOfLines={1}>
                  {match.homeTeamName}
                </Text>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleSetPoint('A')}
                  style={[styles.pointBtn, { minHeight: MIN_TOUCH_TARGET_DP * 1.2 }]}
                >
                  <Text style={styles.pointBtnText}>+1 Point</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleSetWin('A')}
                  style={[styles.setWinBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                >
                  <Text style={styles.setWinText}>Win Set</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.setTeamBox}>
                <Text style={[styles.setTeamName, { color: palette.text }]} numberOfLines={1}>
                  {match.awayTeamName}
                </Text>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleSetPoint('B')}
                  style={[styles.pointBtn, { backgroundColor: '#EF4444', minHeight: MIN_TOUCH_TARGET_DP * 1.2 }]}
                >
                  <Text style={styles.pointBtnText}>+1 Point</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleSetWin('B')}
                  style={[styles.setWinBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                >
                  <Text style={styles.setWinText}>Win Set</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleGenericUndo}
                style={[styles.undoBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="arrow-undo" size={18} color={palette.text} />
                <Text style={[styles.undoBtnText, { color: palette.text }]}>Undo Point</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleCompletePeriod}
                style={[styles.periodCompleteBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Text style={styles.periodCompleteText}>End Set {periodNumber}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              disabled={scoringLocked}
              onPress={() => setShowPeriodScoreBox((v) => !v)}
              style={styles.playerIdsToggle}
            >
              <Ionicons name={showPeriodScoreBox ? 'chevron-up' : 'chevron-down'} size={15} color={palette.accent} />
              <Text style={[styles.playerIdsToggleText, { color: palette.accent }]}>
                {showPeriodScoreBox ? 'Hide Direct Set Score Entry' : `Record Set ${periodNumber} Score Directly`}
              </Text>
            </TouchableOpacity>
            {showPeriodScoreBox && (
              <View style={styles.periodScoreBox}>
                <TextInput
                  style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                  value={periodScoreA}
                  onChangeText={setPeriodScoreA}
                  placeholder={`${match.homeTeamName} pts`}
                  placeholderTextColor={palette.subtext}
                  keyboardType="number-pad"
                  editable={canScore && !loading}
                />
                <TextInput
                  style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                  value={periodScoreB}
                  onChangeText={setPeriodScoreB}
                  placeholder={`${match.awayTeamName} pts`}
                  placeholderTextColor={palette.subtext}
                  keyboardType="number-pad"
                  editable={canScore && !loading}
                />
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={handleSavePeriodScore}
                  style={styles.savePeriodBtn}
                >
                  <Text style={styles.savePeriodBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Generic (Football / Basketball) Scoring Console */}
        {isRaceSport && !isDone && canScore && (
          <TouchableOpacity
            style={[styles.undoBtn, { minHeight: MIN_TOUCH_TARGET_DP, marginTop: 12 }]}
            onPress={() => router.push(`/sports/race/score/${matchId}` as never)}
            accessibilityRole="button"
          >
            <Ionicons name="stopwatch-outline" size={18} color={palette.text} />
            <Text style={[styles.undoBtnText, { color: palette.text }]}>Open Race Scorer</Text>
          </TouchableOpacity>
        )}

        {!isCricket && !isSetBased && !isRaceSport && !isDone && (
          <View style={[styles.consoleCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.consoleHeader}>
              <Text style={[styles.consoleTitle, { color: palette.text }]}>{genericScoreLabel}s · Period {periodNumber}</Text>
              <View style={styles.inningsSelector}>
                {[1, 2, 3, 4].map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPeriodNumber(p)}
                    style={[styles.inningsTab, periodNumber === p && { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.inningsTabText, periodNumber === p && styles.inningsTabTextActive]}>P{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.eventMetaFields}>
              <TextInput
                style={[styles.eventInput, { color: palette.text, borderColor: palette.border }]}
                value={customPlayer}
                onChangeText={setCustomPlayer}
                placeholder="Player name (optional)"
                placeholderTextColor={palette.subtext}
                editable={canScore && !loading}
              />
              <TextInput
                style={[styles.eventInput, styles.minuteInput, { color: palette.text, borderColor: palette.border }]}
                value={eventMinute}
                onChangeText={setEventMinute}
                placeholder="Min"
                placeholderTextColor={palette.subtext}
                keyboardType="number-pad"
                editable={canScore && !loading}
              />
            </View>
            <TextInput
              style={[styles.eventInput, { color: palette.text, borderColor: palette.border, marginTop: 8 }]}
              value={customDesc}
              onChangeText={setCustomDesc}
              placeholder="Commentary (optional)"
              placeholderTextColor={palette.subtext}
              editable={canScore && !loading}
              maxLength={160}
            />

            <View style={styles.genericEventRow}>
              <View style={styles.setTeamBox}>
                <Text style={[styles.setTeamName, { color: palette.text }]} numberOfLines={1}>
                  {match.homeTeamName}
                </Text>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleGenericGoal('A', 1)}
                  style={[styles.goalBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                >
                  <Text style={styles.goalBtnText}>{genericScoreEmoji} +1 {genericScoreLabel}</Text>
                </TouchableOpacity>
                {isFootball && <View style={styles.cardsRow}>
                  <TouchableOpacity disabled={scoringLocked} onPress={() => handleCardEvent('A', 'YELLOW')} style={[styles.cardBtn, { backgroundColor: '#FDE047' }]}>
                    <Text style={styles.cardBtnText}>🟨</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={scoringLocked} onPress={() => handleCardEvent('A', 'RED')} style={[styles.cardBtn, { backgroundColor: '#EF4444' }]}>
                    <Text style={styles.cardBtnText}>🟥</Text>
                  </TouchableOpacity>
                </View>}
              </View>

              <View style={styles.setTeamBox}>
                <Text style={[styles.setTeamName, { color: palette.text }]} numberOfLines={1}>
                  {match.awayTeamName}
                </Text>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleGenericGoal('B', 1)}
                  style={[styles.goalBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
                >
                  <Text style={styles.goalBtnText}>{genericScoreEmoji} +1 {genericScoreLabel}</Text>
                </TouchableOpacity>
                {isFootball && <View style={styles.cardsRow}>
                  <TouchableOpacity disabled={scoringLocked} onPress={() => handleCardEvent('B', 'YELLOW')} style={[styles.cardBtn, { backgroundColor: '#FDE047' }]}>
                    <Text style={styles.cardBtnText}>🟨</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={scoringLocked} onPress={() => handleCardEvent('B', 'RED')} style={[styles.cardBtn, { backgroundColor: '#EF4444' }]}>
                    <Text style={styles.cardBtnText}>🟥</Text>
                  </TouchableOpacity>
                </View>}
              </View>
            </View>

            {isFootball && (
              <View style={styles.quickEventsRow}>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleQuickMatchEvent('HALF_TIME', 'Half Time reached')}
                  style={styles.quickEventChip}
                >
                  <Text style={styles.quickEventText}>⏱️ Half Time</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={scoringLocked}
                  onPress={() => handleQuickMatchEvent('COMMENTARY', 'Foul / Penalty')}
                  style={styles.quickEventChip}
                >
                  <Text style={styles.quickEventText}>⚠️ Foul / Penalty</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.actionRow}>
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleGenericUndo}
                style={[styles.undoBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="arrow-undo" size={18} color={palette.text} />
                <Text style={[styles.undoBtnText, { color: palette.text }]}>Undo Event</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={scoringLocked}
                onPress={handleCompletePeriod}
                style={[styles.periodCompleteBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Text style={styles.periodCompleteText}>End Period {periodNumber}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Quick Route Shortcuts (Scorecard, Race, Match View) */}
        <View style={styles.navShortcuts}>
          {isCricket && (
            <TouchableOpacity
              onPress={() => router.push(`/sports/scorecard/${matchId}`)}
              style={[styles.shortcutBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Ionicons name="newspaper-outline" size={18} color={palette.accent} />
              <Text style={[styles.shortcutText, { color: palette.text }]}>Full Scorecard</Text>
            </TouchableOpacity>
          )}

          {isRaceSport && (
            <TouchableOpacity
              onPress={() => router.push(`/sports/match/race-results?matchId=${matchId}`)}
              style={[styles.shortcutBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Ionicons name="stopwatch-outline" size={18} color={palette.accent} />
              <Text style={[styles.shortcutText, { color: palette.text }]}>Race Standings</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => router.push(`/sports/match/${matchId}`)}
            style={[styles.shortcutBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Ionicons name="tv-outline" size={18} color={palette.accent} />
            <Text style={[styles.shortcutText, { color: palette.text }]}>Match Center</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, fontFamily: 'DMSans-Medium' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { marginRight: 12, padding: 4 },
  headerTitleWrap: { flex: 1 },
  headerTitle: { fontSize: 17, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  headerSubtitle: { fontSize: 12, fontFamily: 'DMSans-Regular' },
  contrastToggleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 16,
  },
  readOnlyText: { flex: 1, fontSize: 12, color: '#92400E', fontFamily: 'DMSans-Medium' },
  scoreCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.sm,
  },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teamColumn: { flex: 1 },
  teamName: { fontSize: 14, fontFamily: 'DMSans-Bold', fontWeight: '700', marginBottom: 4 },
  scoreValue: { fontSize: 22, fontFamily: 'DMSans-Bold', fontWeight: '800' },
  oversLabel: { fontSize: 12, fontFamily: 'DMSans-Regular' },
  vsBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginHorizontal: 8,
  },
  vsText: { fontSize: 11, fontFamily: 'DMSans-Bold', fontWeight: '700', color: '#4B5563' },
  completedBanner: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    alignItems: 'center',
  },
  completedText: { fontSize: 12, fontFamily: 'DMSans-Bold', color: COLORS.success },
  consoleCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.sm,
  },
  consoleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  consoleTitle: { fontSize: 16, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  inningsSelector: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: RADIUS.sm, padding: 2 },
  inningsTab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: RADIUS.sm - 2 },
  inningsTabText: { fontSize: 12, fontFamily: 'DMSans-Bold', color: '#475569' },
  inningsTabTextActive: { color: '#FFFFFF' },
  sectionSubtitle: { fontSize: 11, fontFamily: 'DMSans-Bold', fontWeight: '700', letterSpacing: 0.5, marginBottom: 8 },
  runsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  runBtn: {
    flex: 1,
    minWidth: 48,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boundaryBtn: { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
  sixBtn: { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' },
  runBtnText: { fontSize: 18, fontFamily: 'DMSans-Bold', fontWeight: '800', color: '#1E1B4B' },
  runBtnTextSpecial: { color: '#047857' },
  extrasRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  extraBtn: {
    flex: 1,
    minWidth: 70,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  extraBtnText: { fontSize: 12, fontFamily: 'DMSans-Medium', color: '#334155' },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  wicketTriggerBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#DC2626',
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
  },
  wicketTriggerText: { color: '#FFFFFF', fontSize: 14, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  undoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: RADIUS.md,
    backgroundColor: '#F1F5F9',
  },
  undoBtnText: { fontSize: 13, fontFamily: 'DMSans-Medium' },
  dismissalBox: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
  },
  dismissalTitle: { fontSize: 12, fontFamily: 'DMSans-Bold', color: '#991B1B', marginBottom: 8 },
  dismissalWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dismissalBtn: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F87171',
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 6,
  },
  dismissalBtnText: { fontSize: 11, fontFamily: 'DMSans-Bold', color: '#B91C1C' },
  cancelDismissalBtn: { marginTop: 10, alignSelf: 'center', padding: 4 },
  cancelDismissalText: { fontSize: 12, color: '#6B7280', fontFamily: 'DMSans-Medium' },
  setPointsRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  setTeamBox: { flex: 1, gap: 8 },
  setTeamName: { fontSize: 14, fontFamily: 'DMSans-Bold', textAlign: 'center' },
  pointBtn: {
    backgroundColor: '#2563EB',
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pointBtnText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  setWinBtn: {
    borderWidth: 1,
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  setWinText: { color: '#059669', fontSize: 12, fontFamily: 'DMSans-Bold' },
  eventMetaFields: { flexDirection: 'row', gap: 8, marginTop: 8 },
  eventInput: { minHeight: 42, flex: 1, paddingHorizontal: 10, borderWidth: 1, borderRadius: RADIUS.md, fontSize: 13 },
  minuteInput: { flex: 0.35, textAlign: 'center' },
  genericEventRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  goalBtn: {
    backgroundColor: '#10B981',
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: 'DMSans-Bold' },
  cardsRow: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  cardBtn: {
    width: 44,
    height: 36,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  cardBtnText: { fontSize: 16 },
  navShortcuts: { flexDirection: 'row', gap: 8, marginTop: 8 },
  shortcutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  shortcutText: { fontSize: 12, fontFamily: 'DMSans-Medium' },
  takeoverBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  takeoverBtnText: { color: '#FFFFFF', fontSize: 11, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  leaseActiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  leaseActiveText: { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700', color: '#065F46' },
  lifecycleRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  startMatchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  endMatchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  lifecycleBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  playerIdsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 4,
  },
  playerIdsToggleText: { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  playerIdsCard: { gap: 4, marginTop: 4 },
  periodCompleteBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
  },
  periodCompleteText: { fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.primary },
  periodScoreBox: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' },
  savePeriodBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  savePeriodBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  quickEventsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  quickEventChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
  },
  quickEventText: { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '600', color: '#334155' },
  retryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: RADIUS.md },
  retryBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  liveMetaBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, gap: 6 },
  liveMetaText: { fontSize: 12, fontFamily: 'DMSans-Medium', fontWeight: '600', textAlign: 'center' },
  liveMetaChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  liveMetaPill: { fontSize: 11, fontWeight: '700', color: COLORS.primary, backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  participantRoleRow: { flexDirection: 'row', gap: 6 },
  participantRolePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  participantRoleText: { fontSize: 11, fontFamily: 'DMSans-Bold', fontWeight: '700', color: '#334155' },
  participantChipsScroll: { gap: 8, paddingVertical: 2 },
  participantChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', minWidth: 92 },
  participantChipText: { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700', color: '#0F172A' },
  participantChipSub: { fontSize: 10, color: '#64748B', marginTop: 1 },
});
