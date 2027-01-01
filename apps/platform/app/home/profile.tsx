import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { APP_ACCENTS } from '@/constants/theme';
import {
  ManaAppScreen,
  ManaButton,
  ManaCard,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function ControlProfileTabScreen() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user, logout } = useAuth();
  const accent = APP_ACCENTS.platform.accent;
  const accentText = isDark ? palette.primary : accent;

  const tools = [
    { title: 'Platform Health', subtitle: 'Services, latency, DB pool & outbox', icon: 'pulse-outline' as const, route: '/platform' },
    { title: 'Jobs & Webhooks', subtitle: 'Retry failed idempotent jobs & inbox webhooks', icon: 'refresh-circle-outline' as const, route: '/platform/jobs' },
    { title: 'Incidents & Alerts', subtitle: 'Acknowledge SEV-1/2 probes & resolve alerts', icon: 'alert-circle-outline' as const, route: '/platform/incidents' },
    { title: 'Change Approvals', subtitle: 'Two-person production governance queue', icon: 'checkmark-done-outline' as const, route: '/platform/approvals' },
    { title: 'Tenant Health', subtitle: 'Read-only community status lookup', icon: 'business-outline' as const, route: '/platform/tenants' },
    { title: 'Settings & Biometrics', subtitle: 'Theme & device security preferences', icon: 'settings-outline' as const, route: '/settings' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Control Tools"
        subtitle={user?.email || user?.name || 'SUPER_ADMIN'}
        icon="settings"
        accentColor={accent}
        statusBadge={{ label: 'Verified', variant: 'success', icon: 'shield-checkmark' }}
        rightSlot={
          <TouchableOpacity onPress={toggleTheme} style={s.themeBtn} accessibilityLabel="Toggle dark theme">
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}>
        <ManaCard style={s.listCard}>
          {tools.map((item, idx) => (
            <TouchableOpacity
              key={item.route}
              onPress={() => router.push(item.route as never)}
              style={[s.linkRow, idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border }]}
            >
              <Ionicons name={item.icon} size={20} color={accentText} />
              <View style={{ flex: 1 }}>
                <Text style={[s.linkTitle, { color: palette.text }]}>{item.title}</Text>
                <Text style={[s.meta, { color: palette.textSecondary }]}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          ))}
        </ManaCard>

        <ManaButton label="Sign out" variant="destructive" icon="log-out-outline" onPress={() => void logout()} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 14, paddingBottom: 32 },
  themeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  listCard: { overflow: 'hidden' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  linkTitle: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
});
