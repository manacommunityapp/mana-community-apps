import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function SportsPlayScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.sports.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Sports Hub & Courts', sub: 'Live feed, courts, matches & sports directory', icon: 'football-outline', route: '/sports' },
    { title: 'Matches & Scorecards', sub: 'Live scores, upcoming fixtures & match sheets', icon: 'radio-outline', route: '/sports/matches' },
    { title: 'Open Play Drop-Ins', sub: 'Join community games with open spots today', icon: 'people-outline', route: '/sports-ops/open-play' },
    { title: 'Coaching & Trainers', sub: 'Find verified trainers and book coaching slots', icon: 'barbell-outline', route: '/sports-ops/coaching' },
    { title: 'My Teams & Create Team', sub: 'Manage squads or register a new team', icon: 'shield-outline', route: '/sports/my-teams' },
    { title: 'Challenge & Rankings', sub: 'Challenge neighbours and climb leaderboards', icon: 'podium-outline', route: '/sports/leaderboard' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Play & Teams"
        subtitle="Matches, open play, coaching & rankings"
        accentColor={accent}
        icon="tennisball"
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.map((item) => (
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
