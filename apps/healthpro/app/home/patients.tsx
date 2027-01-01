import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function HealthProPatientsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.healthpro.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Provider Appointments & Records', sub: 'Confirm consultations and review consented patient charts', icon: 'medkit-outline', route: '/health/provider' },
    { title: 'Prescription Follow-ups', sub: 'Track post-visit medication and recovery check-ins', icon: 'clipboard-outline', route: '/healthcare/followups' },
    { title: 'Specialist Referrals', sub: 'Manage outgoing and incoming clinical referrals', icon: 'git-merge-outline', route: '/healthcare/referrals' },
    { title: 'Caregiver Access', sub: 'View authorized caregiver delegations', icon: 'people-outline', route: '/healthcare/caregiver' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Patients & Care"
        subtitle="Appointments, follow-ups & consented records"
        accentColor={accent}
        icon="people"
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.healthpro.accentLight }]}>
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
