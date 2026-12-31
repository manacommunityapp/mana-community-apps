import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { vendorService } from '@/services/vendorService';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerTodayScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { user, roles } = useAuth();
  const { canAccessPortal, canAccessFreshOps, memberships, activeRoles } = useVendorAccess();

  const { data: stats } = useQuery({
    queryKey: ['partner-today-stats', user?.id],
    queryFn: () => vendorService.getDashboardStats().catch(() => null),
    enabled: canAccessPortal,
  });

  const businessTiles = currentApp.hub.filter(
    (item) => !item.roles || item.roles.some((r) => roles.includes(r) || activeRoles.includes(r)),
  );

  const quickWorkspaces: { title: string; subtitle: string; icon: IoniconsName; route: string; show: boolean; color: string }[] = [
    {
      title: 'Dispatch, Scan & Print',
      subtitle: 'AWB & package QR pairing, shipping labels and pickup manifests',
      icon: 'qr-code-outline',
      route: '/vendor/dispatch',
      show: canAccessPortal || canAccessFreshOps,
      color: '#6D28D9',
    },
    {
      title: 'Packing & Fulfilment',
      subtitle: 'Today’s Fresh packing list and stops',
      icon: 'cube-outline',
      route: '/vendor/fresh/packing-manifest',
      show: canAccessFreshOps,
      color: '#0284C7',
    },
    {
      title: 'Kitchen Production',
      subtitle: 'Batch planning and cold-chain release',
      icon: 'nutrition-outline',
      route: '/vendor/fresh/production',
      show: canAccessFreshOps,
      color: '#059669',
    },
    {
      title: 'Lab & Home-Care Orders',
      subtitle: 'Assign collectors and caregivers',
      icon: 'flask-outline',
      route: '/vendor/health-orders',
      show: canAccessPortal,
      color: '#0D9488',
    },
  ];

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <View style={s.headerText}>
          <Text style={[s.title, { color: palette.text }]}>
            {memberships[0]?.vendorBusinessName || user?.fullName || currentApp.name}
          </Text>
          <Text style={[s.subtitle, { color: palette.textSecondary }]} numberOfLines={1}>
            {activeRoles.length > 0 ? activeRoles.join(' · ') : currentApp.tagline}
          </Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" style={s.iconBtn} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={palette.text} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Settings" style={s.iconBtn} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={22} color={palette.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {stats && (
          <View style={s.kpiRow}>
            <View style={[s.kpiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.kpiValue, { color: VENDOR_COLORS.accent }]}>{stats.todayBookings ?? 0}</Text>
              <Text style={[s.kpiLabel, { color: palette.textSecondary }]}>Today’s Bookings</Text>
            </View>
            <View style={[s.kpiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.kpiValue, { color: '#EA580C' }]}>{stats.pendingBookings ?? 0}</Text>
              <Text style={[s.kpiLabel, { color: palette.textSecondary }]}>Pending</Text>
            </View>
            <View style={[s.kpiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.kpiValue, { color: '#7C3AED' }]}>{stats.activeWorkOrders ?? 0}</Text>
              <Text style={[s.kpiLabel, { color: palette.textSecondary }]}>Work Orders</Text>
            </View>
          </View>
        )}

        <Text style={[s.sectionTitle, { color: palette.text }]}>Active Businesses</Text>
        {businessTiles.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.tile, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.tileIcon, { backgroundColor: VENDOR_COLORS.accentLight }]}>
              <Ionicons name={item.icon as IoniconsName} size={22} color={VENDOR_COLORS.accent} />
            </View>
            <View style={s.headerText}>
              <Text style={[s.tileTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.subtitle, { color: palette.textSecondary }]}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}

        {quickWorkspaces.some((w) => w.show) && (
          <>
            <Text style={[s.sectionTitle, { color: palette.text }]}>Operations</Text>
            {quickWorkspaces.filter((w) => w.show).map((w) => (
              <TouchableOpacity
                key={w.route}
                accessibilityRole="button"
                style={[s.tile, { backgroundColor: palette.surface, borderColor: palette.border }]}
                onPress={() => router.push(w.route as never)}
              >
                <View style={[s.tileIcon, { backgroundColor: `${w.color}18` }]}>
                  <Ionicons name={w.icon} size={22} color={w.color} />
                </View>
                <View style={s.headerText}>
                  <Text style={[s.tileTitle, { color: palette.text }]}>{w.title}</Text>
                  <Text style={[s.subtitle, { color: palette.textSecondary }]}>{w.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: 12 },
  headerText: { flex: 1 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  subtitle: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { padding: SPACING.md, paddingTop: 4, gap: 12, paddingBottom: 32 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, borderRadius: RADIUS.lg, borderWidth: 1, padding: 12, ...SHADOWS.sm },
  kpiValue: { fontSize: 20, fontFamily: FONTS.bold },
  kpiLabel: { fontSize: 11, fontFamily: FONTS.medium, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold, marginTop: 6 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  tileIcon: { width: 42, height: 42, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 15, fontFamily: FONTS.bold },
});
