import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function ManageApprovalsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.manage.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Approvals Queue', sub: 'Members, bookings, move-ins and committee sign-offs', icon: 'checkmark-done-outline', route: '/admin-role/tabs/approvals' },
    { title: 'Join Requests', sub: 'Verify new resident & tenant applications', icon: 'person-add-outline', route: '/admin/join-requests' },
    { title: 'Access Requests', sub: 'Gate, turnstile and smart-lock permissions', icon: 'key-outline', route: '/admin/access-requests' },
    { title: 'Access Reviews', sub: 'Periodic security and role audits', icon: 'shield-checkmark-outline', route: '/admin/access-reviews' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Approvals & Requests"
        subtitle="Committee decisions & access sign-offs"
        accentColor={accent}
        icon="checkmark-done"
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
