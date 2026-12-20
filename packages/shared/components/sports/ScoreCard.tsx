import { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { safeFormat } from '@/utils/dateUtils';
import type { MatchDto } from '@/types/api';
import { COLORS, SHADOWS } from '@/constants/config';
import { SPORT_EMOJI, isCricketSport, isSetBasedSport } from '@/constants/sports';
import { Ionicons } from '@expo/vector-icons';

// ── Sport color accent per sport type ────────────────────────────────────────
const SPORT_COLOR: Record<string, string> = {
  CRICKET:      '#059669', // emerald
  FOOTBALL:     '#2563EB', // blue
  BADMINTON:    '#7C3AED', // violet
  TABLE_TENNIS: '#D97706', // amber
  BASKETBALL:   '#DC2626', // red
  VOLLEYBALL:   '#0891B2', // cyan
  CHESS:        '#374151', // gray-dark
  CARROM:       '#EA580C', // orange
  OTHER:        COLORS.primary,
};

// ── Score display ─────────────────────────────────────────────────────────────
function SportScore({ match }: { match: MatchDto }) {
  const sport = match.sport;
  const dispHome = match.homeScoreDisplay;
  const dispAway = match.awayScoreDisplay;

  if (match.status === 'SCHEDULED') {
    return (
      <View style={ss.kickoff}>
        <Text style={ss.kickoffLabel}>KICK-OFF</Text>
        <Text style={ss.time}>{safeFormat(match.scheduledAt, 'h:mm a')}</Text>
      </View>
    );
  }

  if (dispHome != null && String(dispHome).trim() !== '' && dispAway != null && String(dispAway).trim() !== '') {
    return (
      <View style={ss.scoreContent}>
        <View style={ss.scorePair}>
          <Text style={ss.mainScore} numberOfLines={1} adjustsFontSizeToFit>{String(dispHome)}</Text>
          <Text style={ss.scoreDash}>–</Text>
          <Text style={ss.mainScore} numberOfLines={1} adjustsFontSizeToFit>{String(dispAway)}</Text>
        </View>
        {!!match.currentPeriod && <Text style={ss.period}>{match.currentPeriod}</Text>}
      </View>
    );
  }

  if (isSetBasedSport(sport)) {
    return (
      <View style={ss.setsRow}>
        <Text style={ss.setsScore}>{match.homeSetsWon ?? match.homeScore ?? 0}</Text>
        <Text style={ss.setsDash}>–</Text>
        <Text style={ss.setsScore}>{match.awaySetsWon ?? match.awayScore ?? 0}</Text>
        {match.homeSetsWon != null && <Text style={ss.setsSub}> sets</Text>}
      </View>
    );
  }

  return (
    <View style={ss.scoreContent}>
      <View style={ss.genericRow}>
        <Text style={ss.genericScore}>{match.homeScore}</Text>
        <Text style={ss.genericDash}> – </Text>
        <Text style={ss.genericScore}>{match.awayScore}</Text>
      </View>
      {!!match.currentPeriod && <Text style={ss.period}>{match.currentPeriod}</Text>}
    </View>
  );
}

function getCricketScore(match: MatchDto, home: boolean): { score: string; detail?: string } {
  const display = (home ? match.homeScoreDisplay : match.awayScoreDisplay)?.trim();
  const overs = home ? match.homeOvers : match.awayOvers;
  const wickets = home ? match.homeWickets : match.awayWickets;
  const runs = home ? match.homeScore : match.awayScore;

  if (display) {
    if (/pending|yet to bat/i.test(display)) return { score: 'Pending' };
    return { score: display };
  }
  if (!home && match.status !== 'COMPLETED' && !overs && !runs && !wickets) {
    return { score: 'Pending' };
  }

  return {
    score: `${runs}/${wickets ?? 0}`,
    detail: overs ? `${overs} ov` : undefined,
  };
}

function CricketTeamScoreRow({ match, home, won }: { match: MatchDto; home: boolean; won: boolean }) {
  const teamName = home ? match.homeTeamName : match.awayTeamName;
  const suppliedEmoji = home ? match.homeTeamEmoji : match.awayTeamEmoji;
  const teamEmoji = suppliedEmoji && suppliedEmoji !== SPORT_EMOJI.OTHER ? suppliedEmoji : '🏏';
  const { score, detail } = getCricketScore(match, home);

  return (
    <View style={c.cricketTeamRow}>
      <View style={c.cricketTeamInfo}>
        <View style={c.cricketAvatar}><Text style={c.teamEmoji}>{teamEmoji}</Text></View>
        <Text style={[c.cricketTeamName, won && c.teamWon]} numberOfLines={1}>{teamName}</Text>
        {won && <Ionicons name="trophy" size={13} color="#0B8C65" />}
      </View>
      <View style={c.cricketScoreInfo}>
        <Text style={[c.cricketScoreValue, score === 'Pending' && c.cricketPending]} numberOfLines={2} adjustsFontSizeToFit>
          {score}
        </Text>
        {detail && <Text style={c.cricketOvers}>{detail}</Text>}
      </View>
    </View>
  );
}

const ss = StyleSheet.create({
  kickoff:       { alignItems: 'center', gap: 2 },
  kickoffLabel:  { color: COLORS.textMuted, fontSize: 8, fontFamily: 'DMSans-Bold', letterSpacing: 0.7 },
  time:          { fontSize: 15, fontFamily: 'DMSans-Bold', fontWeight: '800', color: COLORS.primary },
  scoreContent:  { alignItems: 'center', gap: 3, maxWidth: '100%' },
  scorePair:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, maxWidth: '100%' },
  mainScore:     { flexShrink: 1, fontSize: 17, fontFamily: 'DMSans-Bold', fontWeight: '900', color: COLORS.text, fontVariant: ['tabular-nums'] },
  cricketScore:  { flexShrink: 1, fontSize: 14, fontFamily: 'DMSans-Bold', fontWeight: '800', color: COLORS.text, fontVariant: ['tabular-nums'] },
  scoreDash:     { color: '#A69BB2', fontSize: 13, fontFamily: 'DMSans-Bold' },
  period:        { color: COLORS.textMuted, fontSize: 9, fontFamily: 'DMSans-SemiBold', textAlign: 'center' },
  pending:       { flexShrink: 1, color: COLORS.textMuted, fontSize: 9, fontFamily: 'DMSans-SemiBold', fontStyle: 'italic' },
  setsRow:       { flexDirection: 'row', alignItems: 'baseline' },
  setsScore:     { fontSize: 23, fontFamily: 'DMSans-Bold', fontWeight: '900', color: COLORS.text, fontVariant: ['tabular-nums'] },
  setsDash:      { fontSize: 16, color: COLORS.textMuted, marginHorizontal: 4 },
  setsSub:       { fontSize: 10, color: COLORS.textMuted },
  genericRow:    { flexDirection: 'row', alignItems: 'center' },
  genericScore:  { fontSize: 22, fontFamily: 'DMSans-Bold', fontWeight: '900', color: COLORS.text, fontVariant: ['tabular-nums'] },
  genericDash:   { fontSize: 16, color: COLORS.textMuted },
});

// ── Pulsing live dot ──────────────────────────────────────────────────────────
function PulsingDot() {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.6, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 1,   duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: 16, height: 16 }}>
      <Animated.View style={[c.livePulseRing, { transform: [{ scale: pulse }] }]} />
      <View style={c.liveDot} />
    </View>
  );
}

// ── ScoreCard ─────────────────────────────────────────────────────────────────
interface ScoreCardProps {
  match:    MatchDto;
  compact?: boolean;
}

export function ScoreCard({ match, compact = false }: ScoreCardProps) {
  const router    = useRouter();
  const isLive    = match.status === 'LIVE';
  const isDone    = match.status === 'COMPLETED';
  const isSetBased = isSetBasedSport(match.sport);
  const isCricket = isCricketSport(match.sport, match.rawSportName)
    || match.homeOvers != null
    || match.awayOvers != null
    || /\d+\s*\/\s*\d+[^\n]*\bov\b/i.test(`${match.homeScoreDisplay || ''} ${match.awayScoreDisplay || ''}`);
  const winnerName = match.winnerTeamName;
  const homeWon   = isDone && (
    winnerName
      ? winnerName === match.homeTeamName
      : isSetBased
        ? (match.homeSetsWon ?? 0) > (match.awaySetsWon ?? 0)
        : match.homeScore > match.awayScore
  );
  const awayWon   = isDone && (
    winnerName
      ? winnerName === match.awayTeamName
      : isSetBased
        ? (match.awaySetsWon ?? 0) > (match.homeSetsWon ?? 0)
        : match.awayScore > match.homeScore
  );

  const sportColor = SPORT_COLOR[match.sport] ?? COLORS.primary;

  return (
    <TouchableOpacity
      style={[c.card, isLive && c.cardLive]}
      onPress={() => router.push(`/sports/match/${match.id}`)}
      activeOpacity={0.82}
    >
      {/* Sport color accent bar at top */}
      <View style={[c.topBar, { backgroundColor: sportColor }]} />

      {/* Meta row: sport emoji + tournament + status badge */}
      <View style={c.meta}>
        <View style={c.sportTag}>
          <Text style={c.sportEmoji}>{SPORT_EMOJI[match.sport]}</Text>
          <Text style={c.sportTagText}>{match.sport.replace(/_/g, ' ')}</Text>
        </View>
        <Text style={c.tournamentName} numberOfLines={1}>{match.tournamentName}</Text>
        {match.round && (
          <View style={c.roundChip}>
            <Text style={c.roundText}>{match.round}</Text>
          </View>
        )}
        {isLive && (
          <View style={c.liveBadge}>
            <PulsingDot />
            <Text style={c.liveText}>LIVE</Text>
            {match.elapsedMinutes != null && (
              <Text style={c.liveMin}>{match.elapsedMinutes}'</Text>
            )}
          </View>
        )}
        {isDone && (
          <View style={c.doneBadge}>
            <Ionicons name="checkmark-circle" size={11} color={COLORS.textMuted} />
            <Text style={c.doneText}>FT</Text>
          </View>
        )}
        {match.status === 'SCHEDULED' && (
          <View style={c.scheduledBadge}>
            <Ionicons name="calendar-outline" size={11} color="#5B4B7A" />
            <Text style={c.scheduledText}>UPCOMING</Text>
          </View>
        )}
      </View>

      {/* Cricket innings are aligned row-by-row so each score stays attached to its team. */}
      {isCricket && match.status !== 'SCHEDULED' ? (
        <View style={c.cricketBody}>
          <CricketTeamScoreRow match={match} home won={homeWon} />
          <View style={c.cricketRowDivider} />
          <CricketTeamScoreRow match={match} home={false} won={awayWon} />
        </View>
      ) : (
        <View style={c.body}>
          <View style={c.teamSide}>
            <View style={c.teamEmojiCircle}>
              <Text style={c.teamEmoji}>{match.homeTeamEmoji || '🏠'}</Text>
            </View>
            <Text style={[c.teamName, homeWon && c.teamWon]} numberOfLines={2}>
              {match.homeTeamName}
            </Text>
            {homeWon && (
              <View style={c.winnerChip}>
                <Ionicons name="trophy" size={9} color="#065F46" />
                <Text style={c.winnerText}>WON</Text>
              </View>
            )}
          </View>
          <View style={c.scoreBox}>
            <SportScore match={match} />
          </View>
          <View style={[c.teamSide, c.teamSideRight]}>
            <View style={c.teamEmojiCircle}>
              <Text style={c.teamEmoji}>{match.awayTeamEmoji || '🏃'}</Text>
            </View>
            <Text style={[c.teamName, { textAlign: 'right' }, awayWon && c.teamWon]} numberOfLines={2}>
              {match.awayTeamName}
            </Text>
            {awayWon && (
              <View style={c.winnerChip}>
                <Ionicons name="trophy" size={9} color="#065F46" />
                <Text style={c.winnerText}>WON</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Venue */}
      {!compact && (match.venue || match.scheduledAt || match.matchNumber != null) && (
        <View style={c.venueRow}>
          {match.venue ? (
            <>
              <Ionicons name="location-outline" size={13} color={COLORS.textMuted} />
              <Text style={c.venue} numberOfLines={1}>{typeof match.venue === 'string' ? match.venue : match.venue?.name ?? ''}</Text>
            </>
          ) : null}
          {match.scheduledAt ? (
            <>
              <Ionicons name="calendar-outline" size={12} color={COLORS.textMuted} />
              <Text style={c.dateText} numberOfLines={1}>{safeFormat(match.scheduledAt, 'MMM d')}</Text>
            </>
          ) : null}
          {match.matchNumber != null && <Text style={c.matchNumber}>MATCH {match.matchNumber}</Text>}
          <Ionicons name="chevron-forward" size={14} color="#A59AAF" />
        </View>
      )}
    </TouchableOpacity>
  );
}

const c = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...SHADOWS.sm,
  },
  cardLive: {
    borderColor: '#FDB7B7',
    borderWidth: 1.5,
    ...SHADOWS.md,
  },
  topBar: {
    height: 4,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    flexWrap: 'wrap',
  },
  sportTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F2EDF7',
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  sportEmoji:     { fontSize: 12 },
  sportTagText:   { color: '#554668', fontSize: 8, fontFamily: 'DMSans-Bold', letterSpacing: 0.45 },
  tournamentName: { fontSize: 11, color: COLORS.textMuted, fontFamily: 'DMSans-SemiBold', fontWeight: '600', flex: 1, minWidth: 56 },
  roundChip: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roundText: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  liveDot:     { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.error, position: 'absolute' },
  livePulseRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FCA5A5',
    opacity: 0.5,
    position: 'absolute',
  },
  liveText:  { fontSize: 10.5, fontWeight: '800', color: COLORS.error, letterSpacing: 0.5 },
  liveMin:   { fontSize: 10.5, color: COLORS.error, fontWeight: '700' },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  doneText: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted },
  scheduledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1ECF7',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  scheduledText: { fontSize: 8, fontFamily: 'DMSans-Bold', color: '#5B4B7A', letterSpacing: 0.3 },

  // Teams & score
  cricketBody: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFEFF',
    borderTopWidth: 1,
    borderTopColor: '#F2EFF5',
    borderBottomWidth: 1,
    borderBottomColor: '#F2EFF5',
  },
  cricketTeamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
    gap: 10,
  },
  cricketTeamInfo: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cricketAvatar: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: '#F3EEF7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE7F2',
  },
  cricketTeamName: { flex: 1, minWidth: 0, color: COLORS.text, fontSize: 12.5, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  cricketScoreInfo: {
    minWidth: 102,
    maxWidth: 142,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F7F4F9',
    borderWidth: 1,
    borderColor: '#EEE8F3',
  },
  cricketScoreValue: { color: COLORS.text, fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] },
  cricketPending: { color: '#7B7087', fontSize: 12, fontFamily: 'DMSans-SemiBold' },
  cricketOvers: { color: COLORS.textMuted, fontSize: 9, fontFamily: 'DMSans-Medium', marginTop: 1 },
  cricketRowDivider: { height: 1, backgroundColor: '#F0ECF3', marginLeft: 40, marginVertical: 4 },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F2EFF5',
    borderBottomWidth: 1,
    borderBottomColor: '#F2EFF5',
  },
  teamSide: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 7,
    minWidth: 0,
  },
  teamSideRight: {
    alignItems: 'flex-end',
  },
  teamEmojiCircle: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#F5F1F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE7F2',
  },
  teamEmoji: { fontSize: 20 },
  teamName: {
    fontSize: 12.5,
    fontFamily: 'DMSans-Bold', fontWeight: '700',
    color: COLORS.text,
  },
  teamWon: { color: COLORS.success },
  winnerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#D1FAE5',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  winnerText: { fontSize: 9, fontWeight: '800', color: '#065F46', letterSpacing: 0.5 },
  scoreBox: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 82,
    maxWidth: 116,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: '#F7F4F9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEE8F3',
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  venue: { fontSize: 10.5, color: COLORS.textMuted, flex: 1, fontFamily: 'DMSans-Medium' },
  dateText: { color: COLORS.textMuted, fontSize: 9, fontFamily: 'DMSans-SemiBold' },
  matchNumber: { color: '#8D8299', fontSize: 8, fontFamily: 'DMSans-Bold', letterSpacing: 0.45 },
});
