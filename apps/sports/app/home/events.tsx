import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;
const ORGANISER_ROLES = ['SPORTS_ADMIN', 'SPORTS_REFEREE', 'SPORTS_TRAINER', 'ADMIN', 'SUPER_ADMIN', 'COMMUNITY_ADMIN'];

export default function SportsEventsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { roles } = useAuth();
  const accent = APP_ACCENTS.sports.accent;
  const canOrganise = roles.some((r) => ORGANISER_ROLES.includes(r));

  const items: { title: string; sub: string; icon: IoniconsName; route: string; show: boolean }[] = [
    { title: 'Tournaments & Brackets', sub: 'Browse fixtures, standings & results', icon: 'trophy-outline', route: '/sports/tournaments', show: true },
    { title: 'My Registrations', sub: 'Active team & individual tournament entries', icon: 'ticket-outline', route: '/sports/registrations', show: true },
    { title: 'Officials & Referees', sub: 'Assigned umpires, scorers & schedules', icon: 'flag-outline', route: '/sports-ops/referees', show: true },
    { title: 'Tournament Sponsors', sub: 'Community sponsors and merchandise', icon: 'ribbon-outline', route: '/sports-ops/sponsors', show: true },
    { title: 'Organiser Console', sub: 'Manage fixtures, scoring & tournament ops', icon: 'settings-outline', route: '/sports-admin/tabs/dashboard', show: canOrganise },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Tournaments & Events"
        subtitle="Leagues, fixtures & organiser tools"
        accentColor={accent}
        icon="trophy"
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.filter((i) => i.show).map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.sports.accentLight }]}>
              <Ionicons name={item.icon} size={20} color={isDark ? palette.primary : accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ))}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
