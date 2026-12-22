import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { workforceAccessService } from '@/services/workforceAccessService';
import { mobilityDriverService } from '@/services/mobilityService';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function FieldDutyScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { user, roles, workforceCapabilities, logout } = useAuth();
  const effectiveRoles = [...roles, ...workforceCapabilities];

  const { data: access } = useQuery({
    queryKey: ['field-workforce-access', user?.id],
    queryFn: () => workforceAccessService.getMyAccess().catch(() => null),
    enabled: Boolean(user?.id),
  });

  const { data: driverProfile } = useQuery({
    queryKey: ['field-driver-profile', user?.id],
    queryFn: () => mobilityDriverService.getMyProfile().catch(() => null),
    enabled: Boolean(access?.hasDriverProfile),
  });

  const modeTiles = currentApp.hub.filter(
    (item) => !item.roles || item.roles.some((r) => effectiveRoles.includes(r)),
  );

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>{user?.fullName || currentApp.name}</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]} numberOfLines={1}>
            {user?.communityName || currentApp.tagline}
          </Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" style={s.iconBtn} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={palette.text} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Settings" style={s.iconBtn} onPress={() => router.push('/settings')}>
          <Ionicons name="settings-outline" size={22} color={palette.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        <View style={[s.statusCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[s.cardTitle, { color: palette.text }]}>Active Duty Status</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            {driverProfile
              ? `Cab Duty: ${driverProfile.availability || 'OFFLINE'} · ${driverProfile.vehicleNumber || 'Vehicle linked'}`
              : 'Location stays off unless an authorized driver shift is active.'}
          </Text>
          <View style={s.badgeRow}>
            {access?.hasDriverProfile && <Text style={s.badge}>Driver</Text>}
            {access?.hasTechnicianProfile && <Text style={s.badge}>Technician</Text>}
            {(access?.freshVendorMemberships?.length ?? 0) > 0 && <Text style={s.badge}>Delivery</Text>}
          </View>
        </View>

        <Text style={[s.sectionTitle, { color: palette.text }]}>Work Modes</Text>
        {modeTiles.map((item) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[s.tile, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.tileIcon, { backgroundColor: `${palette.primary}18` }]}>
              <Ionicons name={item.icon as IoniconsName} size={22} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textSecondary }]}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}

        <TouchableOpacity accessibilityRole="button" style={s.signOutBtn} onPress={() => void logout()}>
          <Text style={s.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { padding: SPACING.md, paddingTop: 4, gap: 12, paddingBottom: 32 },
  statusCard: { padding: 14, borderRadius: RADIUS.lg, borderWidth: 1, gap: 6 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  badge: {
    fontSize: 11,
    fontFamily: FONTS.semiBold,
    color: '#0369A1',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold, marginTop: 4 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  tileIcon: { width: 42, height: 42, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  signOutBtn: { marginTop: 8, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontSize: 14, fontFamily: FONTS.bold, color: '#DC2626' },
});
