import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { sportsService } from '@/services/sportsService';
import {
  ManaAppScreen,
  ManaBadge,
  ManaButton,
  ManaCard,
  ManaMetricTile,
  ManaSkeletonCard,
  ManaStateCard,
  ManaTabletSplit,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function SportsHomeScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user } = useAuth();
  const accent = APP_ACCENTS.sports.accent;

  const { data: liveMatches = [], isLoading: loadingLive, refetch: refetchLive } = useQuery({
    queryKey: ['sports-home-live', user?.communityId],
    queryFn: () => sportsService.getFeedLiveMatches(user?.communityId).catch(() => []),
  });

  const { data: upcomingMatches = [], isLoading: loadingUpcoming, refetch: refetchUpcoming } = useQuery({
    queryKey: ['sports-home-upcoming', user?.communityId],
    queryFn: () => sportsService.getFeedUpcomingMatches(user?.communityId, 5).catch(() => []),
  });

  const { data: tournaments = [], refetch: refetchTournaments } = useQuery({
    queryKey: ['sports-home-tournaments', user?.communityId],
    queryFn: () => sportsService.getOpenTournaments(user?.communityId).catch(() => []),
  });

  const isLoading = loadingLive || loadingUpcoming;
  const featured = liveMatches[0] ?? upcomingMatches[0];
  const isLive = liveMatches.length > 0;

  const onRefresh = () => {
    void Promise.all([refetchLive(), refetchUpcoming(), refetchTournaments()]);
  };

  const primaryPane = (
    <View style={s.colGap}>
      <View style={s.kpiRow}>
        <ManaMetricTile
          label="Live matches"
          value={liveMatches.length}
          tone={liveMatches.length > 0 ? 'success' : 'default'}
          onPress={() => router.push('/sports/matches')}
        />
        <ManaMetricTile
          label="Upcoming"
          value={upcomingMatches.length}
          tone="primary"
          onPress={() => router.push('/sports/matches')}
        />
        <ManaMetricTile
          label="Open leagues"
          value={tournaments.length}
          tone="warning"
          onPress={() => router.push('/sports/tournaments')}
        />
      </View>

      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          {isLive ? 'Live match' : 'Next match'}
        </Text>
        <ManaBadge
          variant={isLive ? 'error' : 'success'}
          label={isLive ? 'Live now' : 'Fixtures'}
          icon={isLive ? 'radio' : 'calendar-outline'}
        />
      </View>

      {isLoading ? (
        <ManaSkeletonCard />
      ) : featured ? (
        <ManaCard style={s.matchCard}>
          <Text style={[s.meta, { color: palette.textMuted }]}>
            {featured.tournamentName || featured.sportName || 'Community Match'}
          </Text>
          <Text style={[s.matchTitle, { color: palette.text }]}>
            {featured.teamAName} vs {featured.teamBName}
          </Text>
          <Text style={[s.meta, { color: palette.textSecondary }]}>
            {featured.venueName || 'Community Ground'} {featured.scheduledAt ? `· ${featured.scheduledAt}` : ''}
          </Text>
          <View style={s.btnRow}>
            <ManaButton
              label="View Match"
              accentColor={accent}
              onPress={() => router.push('/sports/matches')}
              style={{ flex: 1 }}
            />
            <ManaButton
              label="Leaderboard"
              variant="secondary"
              onPress={() => router.push('/sports/leaderboard')}
            />
          </View>
        </ManaCard>
      ) : (
        <ManaStateCard
          kind="empty"
          icon="trophy-outline"
          title="No matches scheduled"
          message="Browse open tournaments, join a team, or host an open play session."
          actionLabel="Explore Sports Hub"
          onAction={() => router.push('/sports')}
        />
      )}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <Text style={[s.sectionTitle, { color: palette.text }]}>Open play &amp; quick actions</Text>
      <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {[
          { title: 'Open Play Sessions', sub: 'Drop-in badminton, cricket & pickleball', route: '/sports-ops/open-play', cta: 'Join' },
          { title: 'Coaching & Trainers', sub: 'Book coaching slots and academy batches', route: '/sports-ops/coaching', cta: 'Book' },
          { title: 'Tournaments & Fixtures', sub: `${tournaments.length} open tournament(s)`, route: '/sports/tournaments', cta: 'View' },
        ].map((item, idx, arr) => (
          <View
            key={item.route}
            style={[
              s.listRow,
              { borderBottomColor: palette.border },
              idx === arr.length - 1 && { borderBottomWidth: 0 },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[s.rowTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push(item.route as never)}
              style={[s.miniBtn, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.sports.accentLight }]}
            >
              <Text style={[s.miniBtnText, { color: isDark ? palette.primary : accent }]}>{item.cta}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={currentApp.name}
        subtitle={user?.communityName || currentApp.tagline}
        accentColor={accent}
        icon="trophy"
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={onRefresh} tintColor={accent} />
        }
      >
        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, paddingBottom: 32 },
  colGap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  matchCard: { gap: 8 },
  matchTitle: { ...DESIGN_TYPOGRAPHY.headlineMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  groupedCard: { borderRadius: RADIUS.lg, borderWidth: 1, overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 62,
  },
  rowTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  miniBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnText: { ...DESIGN_TYPOGRAPHY.labelMd },
});
