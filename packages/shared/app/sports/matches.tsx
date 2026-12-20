import { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ScrollView, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { sportsService, doesSportMatchFilter } from '@/services/sportsService';
import { ScoreCard } from '@/components/sports/ScoreCard';
import { COLORS, SHADOWS, RADIUS } from '@/constants/config';
import { format, addDays, isSameDay, isToday as checkIsToday } from 'date-fns';
import type { MatchDto, SportType } from '@/types/api';

const EMPTY_MATCHES: MatchDto[] = [];

const SPORTS_LIST: { key: SportType | 'ALL'; label: string; emoji: string }[] = [
  { key: 'ALL',          label: 'All Sports',    emoji: '🏅' },
  { key: 'CRICKET',      label: 'Cricket',       emoji: '🏏' },
  { key: 'FOOTBALL',     label: 'Football',      emoji: '⚽' },
  { key: 'BADMINTON',    label: 'Badminton',     emoji: '🏸' },
  { key: 'TABLE_TENNIS', label: 'Table Tennis',  emoji: '🏓' },
  { key: 'BASKETBALL',   label: 'Basketball',    emoji: '🏀' },
  { key: 'VOLLEYBALL',   label: 'Volleyball',    emoji: '🏐' },
  { key: 'CHESS',        label: 'Chess',         emoji: '♟️' },
  { key: 'CARROM',       label: 'Carrom',        emoji: '🎯' },
  { key: 'TENNIS',       label: 'Tennis',        emoji: '🎾' },
  { key: 'PICKLEBALL',   label: 'Pickleball',    emoji: '🏓' },
  { key: 'SWIMMING',     label: 'Swimming',      emoji: '🏊' },
  { key: 'ATHLETICS',    label: 'Athletics',     emoji: '🏃' },
  { key: 'SQUASH',       label: 'Squash',        emoji: '🎾' },
];

function buildDateOptions() {
  const today = new Date();
  return [-2, -1, 0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(today, offset));
}

const STATUS_FILTERS = [
  { key: undefined,    label: 'All',       icon: 'list' as const },
  { key: 'LIVE',       label: 'Live',      icon: 'radio' as const },
  { key: 'SCHEDULED',  label: 'Upcoming',  icon: 'calendar' as const },
  { key: 'COMPLETED',  label: 'Results',   icon: 'checkmark-circle' as const },
];

export default function MatchScheduleScreen() {
  const router   = useRouter();
  const params   = useLocalSearchParams<{ sport?: string }>();
  const dates    = buildDateOptions();
  const today    = new Date();

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [sportFilter,  setSportFilter]  = useState<SportType | 'ALL'>((params.sport as SportType) || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (params.sport) {
      setSportFilter(params.sport as SportType);
    }
  }, [params.sport]);

  const { data: matchesPage, isLoading, refetch, isRefetching } = useQuery({
    queryKey:       ['matches', statusFilter],
    queryFn:        () => sportsService.getMatches(undefined, undefined, statusFilter),
    refetchInterval: statusFilter === 'LIVE' ? 15_000 : false,
  });

  const allMatches = matchesPage?.content ?? EMPTY_MATCHES;
  const matches = useMemo(() => {
    return allMatches.filter((m: any) => {
      if (sportFilter !== 'ALL' && !doesSportMatchFilter(m.rawSportName || m.sport, sportFilter)) {
        return false;
      }
      if (selectedDate) {
        const schedDay = String(m.scheduledAt || '').slice(0, 10);
        if (schedDay !== format(selectedDate, 'yyyy-MM-dd')) return false;
      }
      return true;
    });
  }, [allMatches, sportFilter, selectedDate]);
  const liveCount = matches.filter(m => m.status === 'LIVE').length;
  const upcomingCount = matches.filter(m => m.status === 'SCHEDULED').length;

  const isSelectedToday = selectedDate ? checkIsToday(selectedDate) : false;
  const currentSport = SPORTS_LIST.find(s => s.key === sportFilter);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/sports');
  };


  const listHeader = (
    <View>
      {/* ── Top Header ────────────────────────────────────────────── */}
      <LinearGradient colors={['#251447', '#49236C', '#6B2F73']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.header}>
          <TouchableOpacity onPress={handleBack} hitSlop={8} style={s.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={s.headerCenter}>
            <Text style={s.eyebrow}>SPORTS • COMMUNITY</Text>
            <Text style={s.title}>
              {sportFilter !== 'ALL' ? `${currentSport?.emoji} ${currentSport?.label}` : 'Match Centre'}
            </Text>
            <Text style={s.subTitle}>
              {!selectedDate
                ? 'Follow every game, all in one place'
                : isSelectedToday
                  ? `Today · ${format(selectedDate, 'MMMM d')}`
                  : format(selectedDate, 'EEEE, MMMM d')}
            </Text>
          </View>
          <View style={s.headerIcon}><Ionicons name="trophy-outline" size={20} color="#FFE5A3" /></View>
        </View>
        <View style={s.statsRow}>
          <View style={s.statTile}>
            <Text style={s.statValue}>{matches.length}</Text>
            <Text style={s.statLabel}>MATCHES</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.statTile}>
            <View style={s.statValueRow}><View style={s.liveHeaderDot} /><Text style={s.statValue}>{liveCount}</Text></View>
            <Text style={s.statLabel}>LIVE NOW</Text>
          </View>
          <View style={s.statDivider} />
          <View style={s.statTile}>
            <Text style={s.statValue}>{upcomingCount}</Text>
            <Text style={s.statLabel}>UPCOMING</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Sport Selector Chips ─────────────────────────────────── */}
      <View style={s.sportsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.sportsScroll}
        >
          {SPORTS_LIST.map((sp) => {
            const active = sportFilter === sp.key;
            return (
              <TouchableOpacity
                key={sp.key}
                style={[s.sportChip, active && s.sportChipActive]}
                onPress={() => setSportFilter(sp.key)}
                activeOpacity={0.75}
              >
                <Text style={s.sportEmoji}>{sp.emoji}</Text>
                <Text style={[s.sportLabel, active && s.sportLabelActive]}>
                  {sp.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Interactive Date Selector Strip ───────────────────────── */}
      <View style={s.datesWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.datesScroll}
        >
          <TouchableOpacity
            style={[s.dateCard, selectedDate === null && s.dateCardActive]}
            onPress={() => setSelectedDate(null)}
            activeOpacity={0.8}
          >
            <Text style={[s.dateDayName, selectedDate === null && s.dateDayNameActive]}>ALL</Text>
            <Text style={[s.dateDayNumber, selectedDate === null && s.dateDayNumberActive]}>∞</Text>
            <Text style={[s.dateMonth, selectedDate === null && s.dateMonthActive]}>Dates</Text>
          </TouchableOpacity>
          {dates.map((d) => {
            const active   = selectedDate ? isSameDay(d, selectedDate) : false;
            const isTodayDate = isSameDay(d, today);

            return (
              <TouchableOpacity
                key={d.toISOString()}
                style={[s.dateCard, active && s.dateCardActive, isTodayDate && !active && s.dateCardToday]}
                onPress={() => setSelectedDate(active ? null : d)}
                activeOpacity={0.8}
              >
                {isTodayDate && (
                  <View style={[s.todayBadge, active && s.todayBadgeActive]}>
                    <Text style={[s.todayBadgeText, active && s.todayBadgeTextActive]}>TODAY</Text>
                  </View>
                )}
                <Text style={[s.dateDayName, active && s.dateDayNameActive]}>
                  {format(d, 'EEE')}
                </Text>
                <Text style={[s.dateDayNumber, active && s.dateDayNumberActive]}>
                  {format(d, 'd')}
                </Text>
                <Text style={[s.dateMonth, active && s.dateMonthActive]}>
                  {format(d, 'MMM')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Status Segment Filter ──────────────────────────────────── */}
      <View style={s.statusSection}>
        <View style={s.statusSegment}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={String(f.key)}
                style={[s.segmentBtn, active && s.segmentBtnActive]}
                onPress={() => setStatusFilter(f.key)}
                activeOpacity={0.75}
              >
                {f.key === 'LIVE' && <View style={s.statusLiveDot} />}
                <Text style={[s.segmentText, active && s.segmentTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ── Match Feed ────────────────────────────────────────────── */}
        <View style={s.listHeading}>
          <View>
            <Text style={s.listTitle}>{statusFilter === 'LIVE' ? 'Live action' : statusFilter === 'COMPLETED' ? 'Recent results' : statusFilter === 'SCHEDULED' ? 'Upcoming fixtures' : 'All matches'}</Text>
            <Text style={s.listSubtitle}>{matches.length} {matches.length === 1 ? 'match' : 'matches'}{selectedDate ? ` · ${format(selectedDate, 'EEE, MMM d')}` : ''}</Text>
          </View>
          <View style={s.countPill}><Text style={s.countPillText}>{matches.length}</Text></View>
        </View>
    </View>
  );
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <FlatList
        data={isLoading ? EMPTY_MATCHES : matches}
        keyExtractor={(m) => String(m.id)}
        renderItem={({ item }) => (
          <View style={s.cardWrapper}>
            <ScoreCard match={item} />
          </View>
        )}
        contentContainerStyle={[s.listContent, matches.length === 0 && s.listEmptyContent]}
        ListHeaderComponent={listHeader}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { void refetch(); }}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={isLoading ? (
          <View style={s.loaderContainer}>
            <ActivityIndicator color={COLORS.primary} size="large" />
            <Text style={s.loaderText}>Loading fixtures...</Text>
          </View>
        ) : (
          <View style={s.emptyContainer}>
            <View style={s.emptyIconCircle}>
              <Ionicons name="calendar-outline" size={38} color={COLORS.primary} />
            </View>
            <Text style={s.emptyTitle}>No matches found</Text>
            <Text style={s.emptySubtitle}>
              {selectedDate
                ? `There are no matches scheduled on ${format(selectedDate, 'MMM d, yyyy')}${sportFilter !== 'ALL' ? ` for ${currentSport?.label}` : ''}.`
                : `No matches found${sportFilter !== 'ALL' ? ` for ${currentSport?.label}` : ''}.`}
            </Text>
            <View style={s.emptyActions}>
              {selectedDate && (
                <TouchableOpacity style={s.emptyActionBtn} onPress={() => setSelectedDate(null)}>
                  <Ionicons name="calendar-outline" size={15} color="#fff" />
                  <Text style={s.emptyActionBtnText}>Show All Dates</Text>
                </TouchableOpacity>
              )}
              {sportFilter !== 'ALL' && (
                <TouchableOpacity style={s.emptySecondaryBtn} onPress={() => setSportFilter('ALL')}>
                  <Text style={s.emptySecondaryBtnText}>View All Sports</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F4F9',
  },

  // ── Top Header ──────────────────────────────────────────────────
  hero: {
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  headerCenter: {
    flex: 1,
  },
  eyebrow: {
    color: '#D9C8F1',
    fontSize: 9,
    fontFamily: 'DMSans-Bold',
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  title: {
    fontSize: 23,
    fontFamily: 'Outfit-Bold', fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
  },
  subTitle: {
    fontSize: 12,
    color: '#E4D9F1',
    marginTop: 3,
    fontFamily: 'DMSans-Medium', fontWeight: '500',
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    marginHorizontal: 18,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.11)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  statTile: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { color: '#fff', fontSize: 20, fontFamily: 'DMSans-Bold', fontWeight: '800' },
  statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statLabel: { color: '#D9C8F1', fontSize: 9, fontFamily: 'DMSans-Bold', letterSpacing: 0.8 },
  statDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)' },
  liveHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    borderRadius: RADIUS.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  liveHeaderDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.error,
  },
  liveHeaderText: {
    fontSize: 11,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
    color: COLORS.error,
  },

  // ── Sport Selector Chips ─────────────────────────────────────────
  sportsWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEAF2',
    paddingTop: 3,
  },
  sportsScroll: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sportChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primaryDark,
    ...SHADOWS.sm,
  },
  sportEmoji: {
    fontSize: 14,
  },
  sportLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
  },
  sportLabelActive: {
    color: '#fff',
    fontFamily: 'DMSans-Bold', fontWeight: '700',
  },

  // ── Interactive Date Selector ────────────────────────────────────
  datesWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEAF2',
  },
  datesScroll: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  dateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 62,
    gap: 1,
  },
  dateCardActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    ...SHADOWS.md,
  },
  dateCardToday: {
    borderColor: COLORS.primaryMid,
    backgroundColor: COLORS.primaryLight,
  },
  todayBadge: {
    backgroundColor: COLORS.primaryMid,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginBottom: 2,
  },
  todayBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  todayBadgeText: {
    fontSize: 8,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.3,
  },
  todayBadgeTextActive: {
    color: '#fff',
  },
  dateDayName: {
    fontSize: 11,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  dateDayNameActive: {
    color: 'rgba(255,255,255,0.85)',
  },
  dateDayNumber: {
    fontSize: 18,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
    color: COLORS.text,
  },
  dateDayNumberActive: {
    color: '#fff',
  },
  dateMonth: {
    fontSize: 10,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
    color: COLORS.textMuted,
  },
  dateMonthActive: {
    color: 'rgba(255,255,255,0.8)',
  },

  // ── Status Segment Filter ────────────────────────────────────────
  statusSection: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 5,
  },
  statusSegment: {
    flexDirection: 'row',
    backgroundColor: '#EBE7F0',
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
    borderColor: '#EBE7F0',
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    gap: 4,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surface,
    borderRadius: 11,
    ...SHADOWS.sm,
  },
  statusLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.error,
  },
  segmentText: {
    fontSize: 12,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.primary,
    fontFamily: 'DMSans-Bold', fontWeight: '700',
  },
  listHeading: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 4,
  },
  listTitle: { color: COLORS.text, fontSize: 18, fontFamily: 'Outfit-Bold', fontWeight: '800' },
  listSubtitle: { color: COLORS.textMuted, fontSize: 11, fontFamily: 'DMSans-Medium', marginTop: 2 },
  countPill: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 9,
    borderRadius: 16,
    backgroundColor: '#EEE7F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: { color: COLORS.primary, fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '800' },

  // ── Match List ───────────────────────────────────────────────────
  listContent: {
    paddingBottom: 24,
    gap: 12,
  },
  listEmptyContent: {
    flexGrow: 1,
  },
  cardWrapper: {
    marginHorizontal: 16,
    marginBottom: 2,
  },

  // ── Loading & Empty States ───────────────────────────────────────
  loaderContainer: {
    paddingTop: 60,
    alignItems: 'center',
    gap: 12,
  },
  loaderText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontFamily: 'DMSans-Medium', fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
    color: COLORS.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 9,
    ...SHADOWS.sm,
  },
  emptyActionBtnText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'DMSans-Bold', fontWeight: '700',
  },
  emptySecondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: COLORS.surface,
  },
  emptySecondaryBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
  },
});

