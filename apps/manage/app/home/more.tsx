import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaButton, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function ManageMoreScreen() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { logout } = useAuth();
  const accent = APP_ACCENTS.manage.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'Admin Role Dashboard', sub: 'Full committee role tabs & quick view', icon: 'speedometer-outline', route: '/admin-role/tabs/dashboard' },
    { title: 'Members Directory', sub: 'Residents, owners and tenants', icon: 'people-outline', route: '/admin/members' },
    { title: 'Announcements & Broadcasts', sub: 'Send notices and urgent alerts to residents', icon: 'megaphone-outline', route: '/admin/announcements' },
    { title: 'Academy Admin', sub: 'Approve instructors and academy programs', icon: 'school-outline', route: '/academy/admin' },
    { title: 'Analytics Hub', sub: 'Community, finance, security and ERP insights', icon: 'bar-chart-outline', route: '/analytics' },
    { title: 'Settings & Account', sub: 'Security, notifications and preferences', icon: 'settings-outline', route: '/settings' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="More Tools"
        subtitle="Members, notices, analytics & settings"
        accentColor={accent}
        icon="ellipsis-horizontal"
        rightSlot={
          <ManaButton
            label={isDark ? 'Light' : 'Dark'}
            variant="secondary"
            icon={isDark ? 'sunny-outline' : 'moon-outline'}
            onPress={toggleTheme}
            style={{ minHeight: 40, paddingHorizontal: 10 }}
          />
        }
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

        <View style={{ marginTop: 8 }}>
          <ManaButton label="Sign out" variant="destructive" onPress={() => void logout()} fullWidth />
        </View>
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
