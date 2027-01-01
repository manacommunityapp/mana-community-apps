import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { workforceAccessService } from '@/services/workforceAccessService';
import { mobilityDriverService } from '@/services/mobilityService';
import { freshVendorService } from '@/services/freshVendorService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import {
  ManaAppScreen,
  ManaBadge,
  ManaButton,
  ManaCard,
  ManaMetricTile,
  ManaTabletSplit,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function FieldDutyScreen() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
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

  const canDeliver = Boolean(
    access?.derivedCapabilities.includes('FIELD_DELIVERY') ||
      access?.derivedCapabilities.includes('DELIVERY_STAFF'),
  );

  const { data: deliveries = [] } = useQuery({
    queryKey: ['field-duty-deliveries'],
    queryFn: () => freshVendorService.getMyDeliveries().catch(() => []),
    enabled: canDeliver,
  });

  const pendingDrops = deliveries.filter((d) => d.status !== 'DELIVERED');
  const nextStop = pendingDrops[0];

  const modeTiles = currentApp.hub.filter(
    (item) => !item.roles || item.roles.some((r) => effectiveRoles.includes(r)),
  );

  const primaryPane = (
    <View style={s.colGap}>
      <View style={s.kpiRow}>
        <ManaMetricTile
          label="Pending stops"
          value={pendingDrops.length}
          tone={pendingDrops.length > 0 ? 'primary' : 'success'}
          onPress={() => router.push('/home/route' as never)}
        />
        <ManaMetricTile
          label="Completed"
          value={deliveries.length - pendingDrops.length}
          tone="success"
        />
      </View>

      {nextStop ? (
        <ManaCard variant="accent" accentBorderColor={APP_ACCENTS.field.accent} style={s.nextCard}>
          <View style={s.nextHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[s.nextTitle, { color: palette.text }]}>
                {nextStop.address || nextStop.customerName || nextStop.orderNumber}
              </Text>
              <Text style={[s.sub, { color: palette.textMuted }]}>
                Order #{nextStop.orderNumber} · {nextStop.slot || 'Active stop'}
              </Text>
            </View>
            <ManaBadge variant="info" label="Next stop" icon="navigate" />
          </View>
          <ManaButton
            label="Capture Delivery Proof"
            icon="camera-outline"
            accentColor={APP_ACCENTS.field.accent}
            onPress={() => router.push('/vendor/fresh/delivery-run')}
            fullWidth
          />
        </ManaCard>
      ) : (
        <ManaCard style={s.statusCard}>
          <View style={s.nextHeader}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Active Duty Status</Text>
            <ManaBadge
              variant={driverProfile?.availability === 'ONLINE' ? 'success' : 'neutral'}
              label={driverProfile?.availability || 'Standby'}
            />
          </View>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            {driverProfile
              ? `Cab Duty: ${driverProfile.availability || 'OFFLINE'} · ${driverProfile.vehicleNumber || 'Vehicle linked'}`
              : 'Location stays off unless an authorized driver shift is active.'}
          </Text>
          <View style={s.badgeRow}>
            {access?.hasDriverProfile ? <ManaBadge variant="info" label="Driver" icon="car-outline" /> : null}
            {access?.hasTechnicianProfile ? <ManaBadge variant="info" label="Technician" icon="construct-outline" /> : null}
            {(access?.freshVendorMemberships?.length ?? 0) > 0 ? <ManaBadge variant="success" label="Delivery" icon="bicycle-outline" /> : null}
          </View>
        </ManaCard>
      )}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <Text style={[s.sectionTitle, { color: palette.text }]}>Work Modes</Text>
      <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {modeTiles.map((item, idx) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[
              s.groupRow,
              { borderBottomColor: palette.border },
              idx === modeTiles.length - 1 && { borderBottomWidth: 0 },
            ]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.tileIcon, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.field.accentLight }]}>
              <Ionicons
                name={item.icon as IoniconsName}
                size={20}
                color={isDark ? palette.primary : APP_ACCENTS.field.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textMuted }]} numberOfLines={2}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.footerBtns}>
        <ManaButton
          label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          icon={isDark ? 'sunny-outline' : 'moon-outline'}
          variant="secondary"
          onPress={toggleTheme}
          fullWidth
        />
        <ManaButton
          label="Sign out"
          variant="destructive"
          onPress={() => void logout()}
          fullWidth
        />
      </View>
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={user?.fullName || currentApp.name}
        subtitle={user?.communityName || currentApp.tagline}
        accentColor={APP_ACCENTS.field.accent}
        icon="bicycle"
        onSosPress={() => router.push('/healthguard/sos')}
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />
      <OfflineBanner />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, paddingBottom: 32 },
  colGap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  nextCard: { gap: 14 },
  nextHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  nextTitle: { ...DESIGN_TYPOGRAPHY.headlineMd },
  statusCard: { gap: 8 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  groupedCard: { borderRadius: RADIUS.lg, borderWidth: 1, overflow: 'hidden' },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 60,
  },
  tileIcon: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
  footerBtns: { gap: 10, marginTop: 4 },
});
