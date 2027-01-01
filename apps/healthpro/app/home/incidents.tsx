import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function HealthProIncidentsScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.healthpro.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Emergency Responder Console', sub: 'Accept, route and resolve active community medical emergencies', icon: 'alert-circle-outline', route: '/healthguard/responder' },
    { title: 'Incident Log & History', sub: 'Review past SOS alerts, responder arrival times & notes', icon: 'document-text-outline', route: '/healthguard/incidents' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Emergency Incidents"
        subtitle="Rapid clinical response & escalation"
        accentColor={accent}
        icon="alert-circle"
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: palette.dangerLight }]}>
              <Ionicons name={item.icon} size={20} color={palette.onErrorContainer} />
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
