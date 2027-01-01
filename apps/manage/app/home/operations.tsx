import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function ManageOperationsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.manage.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Helpdesk & Complaints', sub: 'Assign technicians and resolve resident tickets', icon: 'headset-outline', route: '/helpdesk' },
    { title: 'Security & Gate Tablets', sub: 'Guards, gate tablets and visitor reviews', icon: 'shield-checkmark-outline', route: '/admin-role/tabs/security' },
    { title: 'Maintenance (DG & Water)', sub: 'Generator runs, water tanks and daily logs', icon: 'construct-outline', route: '/maintenance' },
    { title: 'Inventory & Assets', sub: 'Stock, audits and asset AMC contracts', icon: 'cube-outline', route: '/inventory' },
    { title: 'AMC Contracts', sub: 'Lift, HVAC and fire safety service schedules', icon: 'document-text-outline', route: '/amc' },
    { title: 'Projects & Capex', sub: 'Society upgrades, budgets & milestones', icon: 'hammer-outline', route: '/projects' },
    { title: 'Meters & IoT Sensors', sub: 'Utility sub-meters and automated alerts', icon: 'speedometer-outline', route: '/iot' },
    { title: 'Governance & Elections', sub: 'Meetings, proposals, voting and records', icon: 'library-outline', route: '/governance' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Estate Operations"
        subtitle="Helpdesk, assets, maintenance & IoT"
        accentColor={accent}
        icon="construct"
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.manage.accentLight }]}>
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
