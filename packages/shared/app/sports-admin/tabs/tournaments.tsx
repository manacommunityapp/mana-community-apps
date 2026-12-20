import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, RADIUS } from '@/constants/config';
import { SPORTS_ADMIN_COLORS } from '@/constants/sportsAdminTheme';
import {
  sportsAdminService,
  type TournamentSummary,
  type TournamentEventPhaseSummary,
} from '@/services/sportsAdminService';

const FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'NEEDS_ACTION', label: 'Needs Action' },
  { key: 'NOT_STARTED', label: 'Not Started' },
  { key: 'REGISTRATION_OPEN', label: 'Reg Open' },
  { key: 'NEEDS_SCHEDULE', label: 'To Schedule' },
  { key: 'SCHEDULE_DRAFT', label: 'Draft Sched' },
  { key: 'SCHEDULED', label: 'Scheduled' },
  { key: 'RUNNING', label: 'Running' },
  { key: 'COMPLETED', label: 'Completed' },
] as const;

const PHASE_META: Record<string, { label: string; color: string; bg: string }> = {
  NEEDS_SCHEDULE: { label: 'Needs Schedule', color: '#B45309', bg: '#FEF3C7' },
  NEEDS_AUCTION: { label: 'Auction Pending', color: '#7E22CE', bg: '#F3E8FF' },
  SCHEDULE_DRAFT: { label: 'Draft Sched', color: '#4338CA', bg: '#E0E7FF' },
  SCHEDULED: { label: 'Scheduled', color: '#0E7490', bg: '#CFFAFE' },
  RUNNING: { label: 'Running', color: '#047857', bg: '#D1FAE5' },
  REGISTRATION_OPEN: { label: 'Reg Open', color: '#1D4ED8', bg: '#DBEAFE' },
  NOT_STARTED: { label: 'Not Started', color: '#475569', bg: '#F1F5F9' },
  COMPLETED: { label: 'Completed', color: '#6D28D9', bg: '#EDE9FE' },
  CANCELLED: { label: 'Cancelled', color: '#BE123C', bg: '#FFE4E6' },
};

function matchesPhaseFilter(ev: TournamentEventPhaseSummary, filter: string): boolean {
  if (filter === 'All') return true;
  const ph = (ev.operationalPhase || 'NOT_STARTED').toUpperCase();
  if (filter === 'NEEDS_ACTION') {
    return ph === 'NOT_STARTED' || ph === 'NEEDS_AUCTION' || ph === 'NEEDS_SCHEDULE' || ph === 'SCHEDULE_DRAFT';
  }
  return ph === filter;
}

export default function TournamentsScreen() {
  const router = useRouter();
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [filter, setFilter] = useState<string>('All');
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const data = await sportsAdminService.getTournaments();
    setTournaments(data);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const filteredTournaments = useMemo(() => {
    if (filter === 'All') return tournaments;
    return tournaments.filter(t => {
      const evs = t.sportsEvents || [];
      if (evs.length > 0) {
        return evs.some(ev => matchesPhaseFilter(ev, filter));
      }
      const st = (t.status || '').toUpperCase();
      if (filter === 'COMPLETED') return st === 'COMPLETED';
      if (filter === 'REGISTRATION_OPEN') return st === 'REGISTRATION_OPEN';
      if (filter === 'NOT_STARTED' || filter === 'NEEDS_ACTION') return st === 'DRAFT' || !st;
      if (filter === 'RUNNING') return st === 'LIVE' || st === 'ONGOING';
      return false;
    });
  }, [tournaments, filter]);

  const toggleExpand = (id: number) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const confirmStatusAction = (
    title: string,
    message: string,
    onConfirm: () => Promise<void>,
  ) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            await onConfirm();
            await load();
          } catch (e: any) {
            Alert.alert('Action Failed', e?.message || 'Could not update event status.');
          }
        },
      },
    ]);
  };

  const renderEventRow = (ev: TournamentEventPhaseSummary) => {
    const phase = (ev.operationalPhase || 'NOT_STARTED').toUpperCase();
    const meta = PHASE_META[phase] || PHASE_META.NOT_STARTED;
    const totalM = Number(ev.scheduleSummary?.totalMatches ?? 0);
    const compM = Number(ev.scheduleSummary?.completedMatches ?? 0);
    const liveM = Number(ev.scheduleSummary?.liveMatches ?? 0);
    const cfgId = ev.scheduleSummary?.configId;

    return (
      <View key={ev.id} style={s.eventRow}>
        <View style={s.eventInfo}>
          <Text style={s.eventName} numberOfLines={1}>{ev.name}</Text>
          <View style={s.eventMetaRow}>
            <View style={[s.phasePill, { backgroundColor: meta.bg }]}>
              <Text style={[s.phasePillText, { color: meta.color }]}>{meta.label}</Text>
            </View>
            {totalM > 0 ? (
              <Text style={s.eventSubText}>
                {compM}/{totalM} done{liveM > 0 ? ` · ${liveM} live` : ''}
              </Text>
            ) : (
              <Text style={s.eventSubText}>
                {ev.registeredCount ?? 0} reg
              </Text>
            )}
          </View>
        </View>

        {phase === 'NOT_STARTED' && (
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#059669' }]}
            onPress={() =>
              confirmStatusAction('Open Registration', `Open registration for "${ev.name}"?`, () =>
                sportsAdminService.updateEventStatus(ev.id, 'REGISTRATION_OPEN'),
              )
            }
          >
            <Text style={s.actionBtnText}>Start Reg</Text>
          </TouchableOpacity>
        )}
        {phase === 'REGISTRATION_OPEN' && (
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#D97706' }]}
            onPress={() =>
              confirmStatusAction('Close Registration', `Close registration for "${ev.name}"?`, () =>
                sportsAdminService.updateEventStatus(ev.id, 'REGISTRATION_CLOSED'),
              )
            }
          >
            <Text style={s.actionBtnText}>Close Reg</Text>
          </TouchableOpacity>
        )}
        {phase === 'SCHEDULE_DRAFT' && cfgId && (
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#4F46E5' }]}
            onPress={() =>
              confirmStatusAction('Publish Schedule', `Publish fixtures for "${ev.name}"?`, () =>
                sportsAdminService.publishSchedule(cfgId),
              )
            }
          >
            <Text style={s.actionBtnText}>Publish</Text>
          </TouchableOpacity>
        )}
        {phase === 'SCHEDULED' && (
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#0891B2' }]}
            onPress={() =>
              confirmStatusAction('Start Event', `Mark "${ev.name}" as LIVE / Running?`, () =>
                sportsAdminService.updateEventStatus(ev.id, 'LIVE'),
              )
            }
          >
            <Text style={s.actionBtnText}>Start Event</Text>
          </TouchableOpacity>
        )}
        {phase === 'RUNNING' && (
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#2563EB' }]}
            onPress={() =>
              confirmStatusAction('Complete Event', `Mark "${ev.name}" as Completed?`, () =>
                sportsAdminService.updateEventStatus(ev.id, 'COMPLETED'),
              )
            }
          >
            <Text style={s.actionBtnText}>Complete</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const statusMeta: Record<string, { color: string; bg: string }> = {
    LIVE: { color: '#047857', bg: '#D1FAE5' },
    ONGOING: { color: SPORTS_ADMIN_COLORS.accent, bg: SPORTS_ADMIN_COLORS.accentLight },
    REGISTRATION_OPEN: { color: '#2563EB', bg: '#DBEAFE' },
    REGISTRATION_CLOSED: { color: '#D97706', bg: '#FEF3C7' },
    DRAFT: { color: '#475569', bg: '#F1F5F9' },
    COMPLETED: { color: COLORS.textMuted, bg: COLORS.surfaceAlt },
  };

  const renderItem = ({ item }: { item: TournamentSummary }) => {
    const meta = statusMeta[(item.status || 'DRAFT').toUpperCase()] || statusMeta.DRAFT;
    const progress = item.maxTeams > 0 ? item.teamsRegistered / item.maxTeams : 0;
    const allEvs = item.sportsEvents || [];
    const matchingEvs = filter === 'All' ? allEvs : allEvs.filter(ev => matchesPhaseFilter(ev, filter));
    const expanded = !!expandedIds[item.id] || (filter !== 'All' && matchingEvs.length > 0);

    const runningCnt = allEvs.filter(e => e.operationalPhase === 'RUNNING').length;
    const schedCnt = allEvs.filter(e => e.operationalPhase === 'SCHEDULED').length;
    const needsSchedCnt = allEvs.filter(e => e.operationalPhase === 'NEEDS_SCHEDULE').length;
    const draftCnt = allEvs.filter(e => e.operationalPhase === 'NOT_STARTED' || e.operationalPhase === 'SCHEDULE_DRAFT').length;

    return (
      <View style={s.card}>
        <TouchableOpacity
          onPress={() => router.push(`/sports/tournament/${item.id}` as any)}
          activeOpacity={0.85}
        >
          <View style={s.cardHeader}>
            <View style={[s.sportBadge, { backgroundColor: SPORTS_ADMIN_COLORS.accentLight }]}>
              <Ionicons name="trophy" size={14} color={SPORTS_ADMIN_COLORS.accent} />
              <Text style={[s.sportText, { color: SPORTS_ADMIN_COLORS.accentDark }]}>
                {item.sport ? formatSport(item.sport) : `${allEvs.length} Events`}
              </Text>
            </View>
            <View style={[s.statusBadge, { backgroundColor: meta.bg }]}>
              <Text style={[s.statusText, { color: meta.color }]}>
                {formatStatus(item.status || 'DRAFT')}
              </Text>
            </View>
          </View>
          <Text style={s.cardTitle}>{item.name}</Text>
          <Text style={s.cardMeta}>
            {allEvs.length} event{allEvs.length !== 1 ? 's' : ''} · Starts: {(item.startDate || '').split('T')[0] || 'TBD'}
          </Text>

          {allEvs.length > 0 && (
            <View style={s.summaryChipsRow}>
              {runningCnt > 0 && (
                <View style={[s.miniChip, { backgroundColor: '#D1FAE5' }]}>
                  <Text style={[s.miniChipText, { color: '#047857' }]}>{runningCnt} Running</Text>
                </View>
              )}
              {schedCnt > 0 && (
                <View style={[s.miniChip, { backgroundColor: '#CFFAFE' }]}>
                  <Text style={[s.miniChipText, { color: '#0E7490' }]}>{schedCnt} Scheduled</Text>
                </View>
              )}
              {needsSchedCnt > 0 && (
                <View style={[s.miniChip, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[s.miniChipText, { color: '#B45309' }]}>{needsSchedCnt} To Schedule</Text>
                </View>
              )}
              {draftCnt > 0 && (
                <View style={[s.miniChip, { backgroundColor: '#F1F5F9' }]}>
                  <Text style={[s.miniChipText, { color: '#475569' }]}>{draftCnt} Draft</Text>
                </View>
              )}
            </View>
          )}

          {item.maxTeams > 0 && (
            <View style={s.progressRow}>
              <Text style={s.progressLabel}>{item.teamsRegistered}/{item.maxTeams} teams</Text>
              <View style={s.progressBar}>
                <View style={[s.progressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
              </View>
            </View>
          )}
        </TouchableOpacity>

        {allEvs.length > 0 && (
          <>
            <TouchableOpacity style={s.expandToggle} onPress={() => toggleExpand(item.id)}>
              <Text style={s.expandToggleText}>
                {expanded ? 'Hide Events' : `Manage Events (${matchingEvs.length})`}
              </Text>
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={SPORTS_ADMIN_COLORS.accent}
              />
            </TouchableOpacity>
            {expanded && (
              <View style={s.eventsContainer}>
                {matchingEvs.map(renderEventRow)}
              </View>
            )}
          </>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Tournaments &amp; Events</Text>
        <Text style={s.headerSub}>{filteredTournaments.length} tournaments shown</Text>
      </View>
      <FlatList
        horizontal
        data={FILTERS}
        keyExtractor={f => f.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filterRow}
        renderItem={({ item: f }) => (
          <TouchableOpacity
            style={[s.filterChip, filter === f.key && s.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[s.filterText, filter === f.key && s.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        )}
      />
      <FlatList
        data={filteredTournaments}
        keyExtractor={t => String(t.id)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={SPORTS_ADMIN_COLORS.accent} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="trophy-outline" size={48} color={COLORS.border} />
            <Text style={s.emptyText}>No tournaments match this status filter</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function formatSport(sport: string): string {
  return sport.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
}
function formatStatus(status: string): string {
  return status.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },

  filterRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: RADIUS.full, backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: SPORTS_ADMIN_COLORS.accent,
    borderColor: SPORTS_ADMIN_COLORS.accent,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  filterTextActive: { color: '#fff' },

  list: { paddingHorizontal: 12, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sportBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: RADIUS.xs, paddingHorizontal: 8, paddingVertical: 3,
  },
  sportText: { fontSize: 10, fontWeight: '700' },
  statusBadge: { borderRadius: RADIUS.xs, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 9, fontWeight: '800' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  cardMeta: { fontSize: 12, color: COLORS.textMuted, marginBottom: 4 },
  summaryChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  miniChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  miniChipText: { fontSize: 10, fontWeight: '700' },

  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  progressLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, width: 80 },
  progressBar: { flex: 1, height: 6, backgroundColor: COLORS.surfaceAlt, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: SPORTS_ADMIN_COLORS.accent, borderRadius: 3 },

  expandToggle: {
    marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  expandToggleText: { fontSize: 12, fontWeight: '700', color: SPORTS_ADMIN_COLORS.accent },
  eventsContainer: { marginTop: 8, gap: 8 },
  eventRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceAlt, gap: 8,
  },
  eventInfo: { flex: 1 },
  eventName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  eventMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  phasePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  phasePillText: { fontSize: 10, fontWeight: '800' },
  eventSubText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  actionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  actionBtnText: { fontSize: 11, fontWeight: '700', color: '#fff' },

  empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { fontSize: 14, color: COLORS.textMuted },
});
