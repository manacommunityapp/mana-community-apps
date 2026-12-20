import { ANIMATED_USE_NATIVE_DRIVER } from '@/utils/animationConfig';
import { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert,
  ActivityIndicator, TouchableOpacity, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLiveScore } from '@/hooks/useLiveScore';
import { useAuth } from '@/hooks/useAuth';
import { sportsService } from '@/services/sportsService';
import { COLORS, RADIUS, SHADOWS } from '@/constants/config';
import { SPORT_EMOJI, getVenueName, getVenueDisplay, isCricketSport, isSetBasedSport, isRaceSport as checkIsRaceSport } from '@/constants/sports';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';
import { safeFormat } from '@/utils/dateUtils';
import { shareMatch } from '@/utils/sportsShare';
import { LiveScoringModal } from '@/components/sports/LiveScoringModal';
import { commuteService } from '@/services/commuteService';
import { useQuery } from '@tanstack/react-query';
import type { MatchDto, MatchEventDto, CommuteRideDto } from '@/types/api';

const EVENT_ICON: Record<string, string> = {
  GOAL:        '⚽', WICKET:    '🏏', POINT:  '🎯',
  CARD:        '🟨', SET_WON:   '🏆', HALF_TIME: '⏱',
  FULL_TIME:   '🏁', COMMENTARY:'💬',
};

// ── Sport-specific scoreboard ──────────────────────────────────
function Scoreboard({ match }: { match: MatchDto }) {
  const sport = match.sport;
  const isLive = match.status === 'LIVE';
  const isDone = match.status === 'COMPLETED';
  const dispHome = match.homeScoreDisplay;
  const dispAway = match.awayScoreDisplay;
  const isCricket = isCricketSport(match.sport, match.rawSportName)
    || match.homeOvers != null
    || match.awayOvers != null
    || /\d+\s*\/\s*\d+[^\n]*\bov\b/i.test(`${match.homeScoreDisplay || ''} ${match.awayScoreDisplay || ''}`);
  const awayPending = !isDone
    && !match.awayOvers
    && (!dispAway || /pending|yet to bat/i.test(dispAway));
  const homeEmoji = match.homeTeamEmoji && match.homeTeamEmoji !== SPORT_EMOJI.OTHER ? match.homeTeamEmoji : '🏏';
  const awayEmoji = match.awayTeamEmoji && match.awayTeamEmoji !== SPORT_EMOJI.OTHER ? match.awayTeamEmoji : '🏏';

  if (isCricket) {
    return (
      <View style={sb.cricketCard}>
        <View style={sb.cricketRow}>
          <View style={sb.inningTeamWrap}>
            <View style={sb.inningEmoji}><Text style={sb.inningEmojiText}>{homeEmoji}</Text></View>
            <View style={sb.inningNameBlock}>
              <Text style={sb.inningLabel}>HOME INNINGS</Text>
              <Text style={sb.inningTeam} numberOfLines={1}>{match.homeTeamName}</Text>
            </View>
          </View>
          <View style={sb.inningScoreBlock}>
            <Text style={sb.runs} numberOfLines={1} adjustsFontSizeToFit>
              {dispHome ? String(dispHome) : `${match.homeScore}/${match.homeWickets ?? 0}`}
            </Text>
            {match.homeOvers && !String(dispHome || '').includes('ov') && <Text style={sb.overs}>{match.homeOvers} overs</Text>}
          </View>
        </View>
        <View style={sb.divider} />
        <View style={sb.cricketRow}>
          <View style={sb.inningTeamWrap}>
            <View style={sb.inningEmoji}><Text style={sb.inningEmojiText}>{awayEmoji}</Text></View>
            <View style={sb.inningNameBlock}>
              <Text style={sb.inningLabel}>AWAY INNINGS</Text>
              <Text style={sb.inningTeam} numberOfLines={1}>{match.awayTeamName}</Text>
            </View>
          </View>
          <View style={sb.inningScoreBlock}>
            {!awayPending ? (
              <Text style={sb.runs} numberOfLines={1} adjustsFontSizeToFit>
                {dispAway ? String(dispAway) : `${match.awayScore}/${match.awayWickets ?? 0}`}
              </Text>
            ) : (
              <Text style={sb.pending}>Pending</Text>
            )}
            {match.awayOvers && !String(dispAway || '').includes('ov') && <Text style={sb.overs}>{match.awayOvers} overs</Text>}
          </View>
        </View>
        {!!match.currentPeriod && isLive && (
          <View style={sb.currentPeriodBadge}>
            <Ionicons name="radio" size={11} color="#9A3412" />
            <Text style={sb.currentPeriodText}>{match.currentPeriod}</Text>
          </View>
        )}
      </View>
    );
  }

  if (isSetBasedSport(sport)) {
    return (
      <View style={sb.setsWrap}>
        <View style={sb.setsTeamCol}>
          <Text style={sb.setsTeam}>{match.homeTeamEmoji || SPORT_EMOJI[sport] || '🏸'} {match.homeTeamName}</Text>
          <Text style={sb.setsTeam}>{match.awayTeamEmoji || SPORT_EMOJI[sport] || '🏸'} {match.awayTeamName}</Text>
        </View>
        <View style={sb.setsScoreCol}>
          <Text style={[sb.setsScore, match.homeSetsWon! > match.awaySetsWon! && sb.setsWinner]}>
            {match.homeSetsWon ?? match.homeScore ?? 0}
          </Text>
          <Text style={[sb.setsScore, match.awaySetsWon! > match.homeSetsWon! && sb.setsWinner]}>
            {match.awaySetsWon ?? match.awayScore ?? 0}
          </Text>
        </View>
        {isLive && (
          <View style={sb.setsGameCol}>
            <Text style={sb.gameScore}>{dispHome || match.homeScore}</Text>
            <Text style={sb.gameScore}>{dispAway || match.awayScore}</Text>
            <Text style={sb.gameLabel}>Current{'\n'}score</Text>
          </View>
        )}
      </View>
    );
  }

  // Generic: football, basketball, volleyball, etc.
  return (
    <View style={sb.genericWrap}>
      <View style={sb.teamBlock}>
        <Text style={sb.bigEmoji}>{match.homeTeamEmoji || '🏅'}</Text>
        <Text style={sb.teamLabel} numberOfLines={2}>{match.homeTeamName}</Text>
      </View>
      <View style={sb.scoreBlock}>
        <Text style={sb.bigScore}>{dispHome || match.homeScore}</Text>
        <Text style={sb.scoreDash}>–</Text>
        <Text style={sb.bigScore}>{dispAway || match.awayScore}</Text>
      </View>
      <View style={sb.teamBlock}>
        <Text style={sb.bigEmoji}>{match.awayTeamEmoji || '🏅'}</Text>
        <Text style={sb.teamLabel} numberOfLines={2}>{match.awayTeamName}</Text>
      </View>
    </View>
  );
}

const sb = StyleSheet.create({
  // Cricket
  cricketCard:  { backgroundColor: COLORS.surfaceAlt, borderColor: COLORS.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, gap: 2 },
  cricketRow:   { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  inningTeamWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  inningEmoji:  { width: 38, height: 38, borderRadius: 13, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  inningEmojiText: { fontSize: 19 },
  inningNameBlock: { flex: 1, minWidth: 0, gap: 3 },
  inningLabel:  { fontSize: 8, color: COLORS.textMuted, fontFamily: 'DMSans-Bold', letterSpacing: 0.7 },
  inningTeam:   { fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.text },
  inningScoreBlock: { minWidth: 108, maxWidth: 180, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 7, backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
  runs:         { fontSize: 20, fontFamily: 'DMSans-Bold', fontWeight: '900', color: COLORS.text, fontVariant: ['tabular-nums'] },
  overs:        { fontSize: 10, color: COLORS.textMuted, fontFamily: 'DMSans-Medium', marginTop: 2 },
  pending:      { fontSize: 13, color: COLORS.textMuted, fontFamily: 'DMSans-SemiBold', fontStyle: 'italic' },
  divider:      { height: 1, backgroundColor: COLORS.border, marginVertical: 2, marginLeft: 48 },
  currentPeriodBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF7ED', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, marginTop: 5 },
  currentPeriodText: { color: '#9A3412', fontSize: 10, fontFamily: 'DMSans-Bold' },
  // Badminton / TT
  setsWrap:     { flexDirection: 'row', alignItems: 'center', gap: 16 },
  setsTeamCol:  { flex: 1, gap: 10 },
  setsTeam:     { fontSize: 14, fontWeight: '600', color: COLORS.text },
  setsScoreCol: { alignItems: 'center', gap: 10 },
  setsScore:    { fontSize: 32, fontWeight: '900', color: COLORS.textMuted, width: 44, textAlign: 'center' },
  setsWinner:   { color: COLORS.primary },
  setsGameCol:  { alignItems: 'center', gap: 0, backgroundColor: '#EEF2FF', borderRadius: 10, padding: 8 },
  gameScore:    { fontSize: 22, fontWeight: '800', color: COLORS.primary, lineHeight: 28 },
  gameLabel:    { fontSize: 9, color: COLORS.primary, textAlign: 'center', marginTop: 4 },
  // Generic
  genericWrap:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teamBlock:    { flex: 1, alignItems: 'center', gap: 6 },
  bigEmoji:     { fontSize: 40 },
  teamLabel:    { fontSize: 13, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  scoreBlock:   { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  bigScore:     { fontSize: 48, fontWeight: '900', color: COLORS.text },
  scoreDash:    { fontSize: 32, color: COLORS.textMuted },
});

// ── Event row ──────────────────────────────────────────────────
function EventRow({ ev }: { ev: MatchEventDto }) {
  return (
    <View style={er.row}>
      <Text style={er.icon}>{EVENT_ICON[ev.type] ?? '•'}</Text>
      <View style={er.body}>
        <Text style={er.desc}>{ev.description}</Text>
        {ev.playerName && <Text style={er.player}>{ev.playerName}</Text>}
      </View>
      <Text style={er.time}>
        {ev.minute != null ? `${ev.minute}'` : ev.over ?? (ev.timestamp ? safeFormat(ev.timestamp, 'h:mm a') : '')}
      </Text>
    </View>
  );
}

const er = StyleSheet.create({
  row:    { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 9, paddingHorizontal: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  icon:   { fontSize: 18, width: 24, textAlign: 'center', marginTop: 1 },
  body:   { flex: 1, gap: 1 },
  desc:   { fontSize: 14, color: COLORS.text, lineHeight: 19 },
  player: { fontSize: 12, color: COLORS.primary, fontFamily: 'DMSans-SemiBold', fontWeight: '600' },
  time:   { fontSize: 12, color: COLORS.textMuted, fontWeight: '600', minWidth: 38, textAlign: 'right' },
});

// ── Main screen ────────────────────────────────────────────────
export default function LiveMatchScreen() {
  const { id }    = useLocalSearchParams<{ id: string }>();
  const router    = useRouter();
  const auth      = useAuth();
  const flashAnim = useRef(new Animated.Value(0)).current;
  const [showScorer, setShowScorer] = useState(false);
  const [startingMatch, setStartingMatch] = useState(false);

  const { match, events, liveMeta, isLoading, connected, refetch } = useLiveScore(Number(id));

  // Derive venue string for ride search
  const venueStr = match ? getVenueName(match.venue) : '';

  // Fetch rides to this venue only when match is scheduled
  const { data: ridesPage } = useQuery({
    queryKey: ['rides-to-venue', venueStr],
    queryFn:  () => commuteService.searchRides(venueStr, 0),
    enabled:  Boolean(venueStr) && match?.status === 'SCHEDULED',
    staleTime: 60_000,
  });
  const nearbyRides = (ridesPage?.content ?? []).slice(0, 3);

  const canScore = canScoreSportsMatch(auth);

  const handleStartMatch = async () => {
    if (!canScore || !match) return;
    setStartingMatch(true);
    try {
      await sportsService.updateMatchStatus(match.id, 'LIVE');
      await refetch();
    } catch (err: any) {
      Alert.alert('Could Not Start Match', err?.response?.data?.message || err?.message || 'Please try again.');
    } finally {
      setStartingMatch(false);
    }
  };

  const prevEventsLen = useRef(0);

  // Flash on new events
  useEffect(() => {
    if (events.length > prevEventsLen.current) {
      prevEventsLen.current = events.length;
      Animated.sequence([
        Animated.timing(flashAnim, { toValue: 1, duration: 150, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
        Animated.timing(flashAnim, { toValue: 0, duration: 400, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
      ]).start();
    }
  }, [events.length, flashAnim]);

  if (isLoading) {
    return (
      <SafeAreaView style={scr.container} edges={['top']}>
        <ActivityIndicator style={{ flex: 1 }} color={COLORS.primary} size="large" />
      </SafeAreaView>
    );
  }
  if (!match) {
    return (
      <SafeAreaView style={scr.container} edges={['top']}>
        <View style={scr.topBar}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={scr.back}>‹</Text>
          </TouchableOpacity>
          <Text style={scr.sport}>Match Detail</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
          <Text style={{ fontSize: 34 }}>🏟️</Text>
          <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text }}>Match details unavailable</Text>
          <TouchableOpacity onPress={() => { void refetch(); }} style={{ backgroundColor: COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isLive  = match.status === 'LIVE';
  const isDone  = match.status === 'COMPLETED';
  const isRaceSport = checkIsRaceSport(match.sport);

  return (
    <SafeAreaView style={scr.container} edges={['top']}>
      {/* Top bar */}
      <View style={scr.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={scr.back}>‹</Text>
        </TouchableOpacity>
        <View style={scr.topMid}>
          <Text style={scr.sport}>{SPORT_EMOJI[match.sport] ?? '🏅'} {match.tournamentName}</Text>
          {match.round && <Text style={scr.round}>{match.round}</Text>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {isLive && (
            <View style={scr.liveBadge}>
              <View style={scr.liveDot} />
              <Text style={scr.liveText}>LIVE</Text>
              {!connected && <Text style={scr.reconnect}> ·Reconnecting</Text>}
            </View>
          )}
          {isLive && (
            <TouchableOpacity
              style={scr.watchLiveBtn}
              onPress={() => router.push(`/sports/stream/${id}` as never)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Watch live stream"
            >
              <Ionicons name="videocam" size={12} color="#fff" />
              <Text style={scr.watchLiveText}>Watch Live</Text>
            </TouchableOpacity>
          )}
          {isDone && <Text style={scr.doneBadge}>FT</Text>}
          <TouchableOpacity
            onPress={() => shareMatch(match)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={scr.topShareBtn}
            accessibilityLabel="Share match summary"
          >
            <Ionicons name="share-social-outline" size={17} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>
        {/* Scoreboard */}
        <View style={scr.scoreSection}>
          {/* Period / time */}
          {isLive && match.currentPeriod && (
            <Text style={scr.period}>
              {match.currentPeriod}
              {match.elapsedMinutes != null ? ` · ${match.elapsedMinutes}'` : ''}
            </Text>
          )}
          {match.status === 'SCHEDULED' && (
            <Text style={scr.scheduledTime}>
              {safeFormat(match.scheduledAt, 'EEE, dd MMM · h:mm a', 'Scheduled')}
            </Text>
          )}
          {(() => {
            const venueStr = getVenueDisplay(match.venue);
            return venueStr ? (
              <Text style={scr.venue}>📍 {venueStr}</Text>
            ) : null;
          })()}

          <Animated.View style={[scr.scoreboard, { opacity: flashAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) }]}>
            <Scoreboard match={match} />
          </Animated.View>

          {isCricketSport(match.sport, match.rawSportName) && liveMeta && (liveMeta.strikerName || liveMeta.bowlerName || (liveMeta.thisOver && liveMeta.thisOver.length > 0)) && (
            <View style={scr.liveMetaBox}>
              {(liveMeta.strikerName || liveMeta.bowlerName) && (
                <View style={scr.liveMetaTop}>
                  {liveMeta.strikerName && (
                    <Text style={scr.liveMetaText} numberOfLines={1}>
                      🏏 {liveMeta.strikerName}*{liveMeta.nonStrikerName ? ` · ${liveMeta.nonStrikerName}` : ''}
                    </Text>
                  )}
                  {liveMeta.bowlerName && (
                    <Text style={scr.liveMetaText} numberOfLines={1}>
                      🎯 {liveMeta.bowlerName}
                    </Text>
                  )}
                </View>
              )}
              {(liveMeta.runRate || liveMeta.target != null || (liveMeta.thisOver && liveMeta.thisOver.length > 0)) && (
                <View style={scr.liveMetaBottom}>
                  {liveMeta.runRate && <Text style={scr.liveMetaPill}>CRR {liveMeta.runRate}</Text>}
                  {liveMeta.target != null && liveMeta.target > 0 && <Text style={scr.liveMetaPill}>Target {liveMeta.target}</Text>}
                  {liveMeta.thisOver && liveMeta.thisOver.length > 0 && (
                    <Text style={scr.liveMetaPill}>This over: {liveMeta.thisOver.join(' · ')}</Text>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Official Scorer trigger buttons */}
          {canScore && !isDone && (
            <View style={{ gap: 8, marginTop: 10 }}>
              {match.status === 'SCHEDULED' && (
                <TouchableOpacity
                  style={[scr.scorerTriggerBtn, { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' }]}
                  onPress={handleStartMatch}
                  disabled={startingMatch}
                  activeOpacity={0.85}
                >
                  <Ionicons name="play-circle" size={16} color="#059669" />
                  <Text style={[scr.scorerTriggerText, { color: '#059669' }]}>
                    {startingMatch ? 'Starting Match...' : 'Start Match (Go Live)'}
                  </Text>
                </TouchableOpacity>
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {!isRaceSport && <TouchableOpacity
                  style={[scr.scorerTriggerBtn, { flex: 1 }]}
                  onPress={() => setShowScorer(true)}
                  activeOpacity={0.85}
                >
                  <View style={scr.scorerTriggerBadge}>
                    <Ionicons name="flash" size={12} color="#fff" />
                  </View>
                  <Text style={scr.scorerTriggerText}>Quick Sheet</Text>
                </TouchableOpacity>}
                <TouchableOpacity
                  style={[scr.scorerTriggerBtn, { flex: 1, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}
                  onPress={() => router.push(isRaceSport ? `/sports/race/score/${id}` as never : `/sports/match/score/${id}`)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="expand" size={14} color={COLORS.primary} />
                  <Text style={[scr.scorerTriggerText, { color: COLORS.primary }]}>{isRaceSport ? 'Race Scorer' : 'Fullscreen Scorer'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {isDone && (
            <View style={scr.resultBanner}>
              <Text style={scr.resultText}>
                {match.winnerTeamName
                  ? `${match.winnerTeamName} won!`
                  : match.homeScore > match.awayScore
                  ? `${match.homeTeamName} won!`
                  : match.awayScore > match.homeScore
                  ? `${match.awayTeamName} won!`
                  : 'Match drawn!'
                }
              </Text>
            </View>
          )}
        </View>

        {/* Event feed header — sticky */}
        <View style={scr.feedHeader}>
          <Text style={scr.feedTitle}>
            {isLive ? '🔴 Live Commentary' : 'Match Events'}
          </Text>
          <Text style={scr.feedCount}>{events.length} events</Text>
        </View>

        {/* Events */}
        {events.length === 0 ? (
          <View style={scr.noEvents}>
            <Text style={scr.noEventsText}>
              {isLive ? 'Match has started. Events will appear here.' : 'No events recorded.'}
            </Text>
          </View>
        ) : (
          [...events].reverse().map((ev) => <EventRow key={ev.id} ev={ev} />)
        )}

        {/* Action buttons row */}
        <View style={scr.actionRow}>
          <TouchableOpacity
            style={scr.actionBtn}
            onPress={() => router.push(`/sports/photos/${match.id}`)}
          >
            <Text style={scr.actionBtnText}>📸 Photos</Text>
          </TouchableOpacity>
          {isCricketSport(match.sport, match.rawSportName) && (
            <TouchableOpacity
              style={scr.actionBtn}
              onPress={() => router.push(`/sports/scorecard/${match.id}`)}
            >
              <Text style={scr.actionBtnText}>📋 Scorecard</Text>
            </TouchableOpacity>
          )}
          {isDone && (
            <TouchableOpacity
              style={scr.actionBtn}
              onPress={() => router.push(`/sports/rate/${match.id}`)}
            >
              <Text style={scr.actionBtnText}>⭐ Rate Players</Text>
            </TouchableOpacity>
          )}
          {isRaceSport ? (
            <TouchableOpacity
              style={scr.actionBtn}
              onPress={() => router.push(`/sports/match/race-results?id=${match.id}` as never)}
            >
              <Text style={scr.actionBtnText}>🏁 Race Results</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={scr.actionBtn}
            onPress={() => shareMatch(match)}
          >
            <Text style={scr.actionBtnText}>📤 Share Match</Text>
          </TouchableOpacity>
          {canScore && (
            <TouchableOpacity
              style={scr.actionBtn}
              onPress={() => router.push(`/sports/stream/manage/${match.id}` as never)}
            >
              <Text style={scr.actionBtnText}>📹 Stream</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Scheduled info */}
        {match.status === 'SCHEDULED' && (
          <View style={scr.scheduledCard}>
            <Text style={scr.scheduledEmoji}>⏰</Text>
            <Text style={scr.scheduledTitle}>Match not started yet</Text>
            <Text style={scr.scheduledSub}>
              Scheduled for {safeFormat(match.scheduledAt, 'EEEE, dd MMMM · h:mm a', 'upcoming date')}
            </Text>
          </View>
        )}

        {/* ── Rides to Venue ── */}
        {match.status === 'SCHEDULED' && venueStr ? (
          <View style={scr.ridesCard}>
            <View style={scr.ridesHeader}>
              <Text style={scr.ridesTitle}>🚗  Rides to Venue</Text>
              <TouchableOpacity
                onPress={() => router.push(`/commute/find-rides?destination=${encodeURIComponent(venueStr)}` as never)}
              >
                <Text style={scr.ridesLink}>Find more →</Text>
              </TouchableOpacity>
            </View>
            {nearbyRides.length === 0 ? (
              <TouchableOpacity
                style={scr.offerRideBtn}
                onPress={() => router.push(`/commute/offer-ride?to=${encodeURIComponent(venueStr)}` as never)}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={16} color={COLORS.primary} />
                <Text style={scr.offerRideBtnText}>Be the first to offer a ride to this venue</Text>
              </TouchableOpacity>
            ) : (
              <>
                {nearbyRides.map((ride: CommuteRideDto) => (
                  <TouchableOpacity
                    key={ride.id}
                    style={scr.rideRow}
                    onPress={() => router.push(`/commute/ride/${ride.id}` as never)}
                    activeOpacity={0.8}
                  >
                    <View style={scr.rideAvatar}>
                      <Text style={scr.rideAvatarText}>{ride.driverName?.[0] ?? '?'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={scr.rideDriver} numberOfLines={1}>{ride.driverName}</Text>
                      <Text style={scr.rideMeta}>{safeFormat(ride.departureTime, 'h:mm a')}  ·  {ride.availableSeats} seat{ride.availableSeats !== 1 ? 's' : ''} left</Text>
                    </View>
                    <Text style={scr.ridePrice}>{ride.free ? 'Free' : `₹${ride.pricePerSeat}`}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={[scr.offerRideBtn, { marginTop: 4 }]}
                  onPress={() => router.push(`/commute/offer-ride?to=${encodeURIComponent(venueStr)}` as never)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle-outline" size={15} color={COLORS.primary} />
                  <Text style={scr.offerRideBtnText}>Offer a ride to this match</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Live Umpire / Scorer Modal */}
      {match && (
        <LiveScoringModal
          visible={showScorer}
          match={match}
          onClose={() => setShowScorer(false)}
          onRefreshMatch={refetch}
        />
      )}
    </SafeAreaView>
  );
}

const scr = StyleSheet.create({
  container:      { flex: 1, backgroundColor: COLORS.background },
  topBar:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 10 },
  back:           { fontSize: 30, color: COLORS.primary, lineHeight: 34, fontWeight: '300' },
  topMid:         { flex: 1, gap: 1 },
  sport:          { fontSize: 13, fontFamily: 'DMSans-SemiBold', fontWeight: '600', color: COLORS.text },
  round:          { fontSize: 11, color: COLORS.textMuted },
  topShareBtn:    { padding: 6, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  liveBadge:      { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEE2E2', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  liveDot:        { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.error },
  liveText:       { fontSize: 11, fontWeight: '800', color: COLORS.error },
  watchLiveBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#dc2626', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  watchLiveText:  { fontSize: 11, fontWeight: '700', color: '#fff' },
  reconnect:      { fontSize: 10, color: COLORS.textMuted },
  doneBadge:      { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  scoreSection:   { backgroundColor: COLORS.surface, padding: 20, gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  period:         { fontSize: 13, fontWeight: '700', color: COLORS.error, textAlign: 'center', letterSpacing: 0.5 },
  liveMetaBox:    { backgroundColor: '#F8FAFC', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  liveMetaTop:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  liveMetaText:   { fontSize: 12, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  liveMetaBottom: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  liveMetaPill:   { fontSize: 11, fontWeight: '600', color: COLORS.primary, backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  scheduledTime:  { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
  venue:          { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  scoreboard:     { paddingVertical: 8 },
  scorerTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1.5,
    borderColor: COLORS.primaryMid,
    borderRadius: RADIUS.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 4,
    ...SHADOWS.sm,
  },
  scorerTriggerBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scorerTriggerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
    color: COLORS.primary,
  },
  resultBanner:   { backgroundColor: '#EEF2FF', borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  resultText:     { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  feedHeader:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  feedTitle:      { fontSize: 14, fontWeight: '700', color: COLORS.text },
  feedCount:      { fontSize: 12, color: COLORS.textMuted },
  actionRow:      { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  actionBtn:      { flex: 1, backgroundColor: '#EEF2FF', borderRadius: 10, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: '#C7D2FE' },
  actionBtnText:  { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  noEvents:       { padding: 32, alignItems: 'center' },
  noEventsText:   { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  scheduledCard:  { alignItems: 'center', padding: 40, gap: 10 },
  scheduledEmoji: { fontSize: 48 },
  scheduledTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  scheduledSub:   { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },

  ridesCard:      { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 10, marginHorizontal: 14 },
  ridesHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ridesTitle:     { fontSize: 14, fontWeight: '700', color: COLORS.text },
  ridesLink:      { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  rideRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border },
  rideAvatar:     { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  rideAvatarText: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  rideDriver:     { fontSize: 13, fontWeight: '600', color: COLORS.text },
  rideMeta:       { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  ridePrice:      { fontSize: 13, fontWeight: '800', color: '#059669' },
  offerRideBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  offerRideBtnText:{ fontSize: 12, fontWeight: '600', color: COLORS.primary, flex: 1 },
});

