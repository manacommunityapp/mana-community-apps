import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { vendorService } from '@/services/vendorService';
import {
  ManaAppScreen,
  ManaBadge,
  ManaButton,
  ManaCard,
  ManaMetricTile,
  ManaStateCard,
  ManaTabletSplit,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function PartnerTodayScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user, roles } = useAuth();
  const { canAccessPortal, canAccessFreshOps, memberships, activeRoles } = useVendorAccess();

  const { data: stats, isFetching, refetch } = useQuery({
    queryKey: ['partner-today-stats', user?.id],
    queryFn: () => vendorService.getDashboardStats().catch(() => null),
    enabled: canAccessPortal,
  });

  const { data: bookings = [] } = useQuery({
    queryKey: ['partner-today-bookings', user?.id],
    queryFn: () => vendorService.getBookings().catch(() => []),
    enabled: canAccessPortal,
  });

  const pendingBookings = bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'IN_PROGRESS').slice(0, 3);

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
      color: APP_ACCENTS.partner.accent,
    },
    {
      title: 'Fresh Packing Manifest',
      subtitle: 'Today’s Fresh packing list and stops',
      icon: 'cube-outline',
      route: '/vendor/fresh/packing-manifest',
      show: canAccessFreshOps,
      color: APP_ACCENTS.field.accent,
    },
    {
      title: 'Kitchen Production',
      subtitle: 'Batch planning and cold-chain release',
      icon: 'nutrition-outline',
      route: '/vendor/fresh/production',
      show: canAccessFreshOps,
      color: APP_ACCENTS.sports.accent,
    },
    {
      title: 'Lab & Home-Care Orders',
      subtitle: 'Assign collectors and caregivers',
      icon: 'flask-outline',
      route: '/vendor/health-orders',
      show: canAccessPortal,
      color: APP_ACCENTS.healthpro.accent,
    },
  ];

  const primaryPane = (
    <View style={s.colGap}>
      {/* Action-Needed Orders */}
      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          Action needed ({stats?.pendingBookings ?? pendingBookings.length})
        </Text>
        <TouchableOpacity onPress={() => router.push('/home/orders' as never)}>
          <Text style={[s.sectionLink, { color: isDark ? palette.primary : APP_ACCENTS.partner.accent }]}>
            All orders
          </Text>
        </TouchableOpacity>
      </View>

      {pendingBookings.length === 0 ? (
        <ManaStateCard
          kind="empty"
          icon="checkmark-done-outline"
          title="No pending confirmations"
          message="New customer bookings and service requests awaiting your confirmation will appear here."
          actionLabel={canAccessPortal ? 'Open Vendor Portal' : undefined}
          onAction={canAccessPortal ? () => router.push('/vendor/tabs/bookings') : undefined}
        />
      ) : (
        pendingBookings.map((b) => (
          <ManaCard key={b.id} style={s.orderCard}>
            <View style={s.orderHead}>
              <View style={{ flex: 1 }}>
                <Text style={[s.orderTitle, { color: palette.text }]} numberOfLines={1}>{b.service}</Text>
                <Text style={[s.orderSub, { color: palette.textMuted }]} numberOfLines={1}>
                  {b.customerName} · {b.flat}
                </Text>
              </View>
              <ManaBadge variant="warning" label={b.status} />
            </View>
            <View style={s.orderActions}>
              <ManaButton
                label="Review Order"
                onPress={() => router.push('/vendor/tabs/bookings')}
                accentColor={APP_ACCENTS.partner.accent}
                style={{ flex: 1 }}
              />
            </View>
          </ManaCard>
        ))
      )}

      {/* Workspace Shortcuts */}
      {quickWorkspaces.some((w) => w.show) ? (
        <>
          <Text style={[s.sectionTitle, { color: palette.text, marginTop: 4 }]}>Operations</Text>
          <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            {quickWorkspaces.filter((w) => w.show).map((w, idx, arr) => (
              <TouchableOpacity
                key={w.route}
                accessibilityRole="button"
                style={[
                  s.groupRow,
                  { borderBottomColor: palette.border },
                  idx === arr.length - 1 && { borderBottomWidth: 0 },
                ]}
                onPress={() => router.push(w.route as never)}
              >
                <View style={[s.tileIcon, { backgroundColor: isDark ? `${w.color}26` : `${w.color}18` }]}>
                  <Ionicons name={w.icon} size={20} color={w.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.tileTitle, { color: palette.text }]}>{w.title}</Text>
                  <Text style={[s.tileSub, { color: palette.textMuted }]}>{w.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <Text style={[s.sectionTitle, { color: palette.text }]}>Active Businesses</Text>
      <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {businessTiles.map((item, idx) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[
              s.groupRow,
              { borderBottomColor: palette.border },
              idx === businessTiles.length - 1 && { borderBottomWidth: 0 },
            ]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.tileIcon, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.partner.accentLight }]}>
              <Ionicons
                name={item.icon as IoniconsName}
                size={20}
                color={isDark ? palette.primary : APP_ACCENTS.partner.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.tileTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.tileSub, { color: palette.textMuted }]} numberOfLines={2}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={memberships[0]?.vendorBusinessName || user?.fullName || currentApp.name}
        subtitle={activeRoles.length > 0 ? activeRoles.join(' · ') : currentApp.tagline}
        accentColor={APP_ACCENTS.partner.accent}
        icon="storefront"
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={() => { void refetch(); }}
            tintColor={APP_ACCENTS.partner.accent}
          />
        }
      >
        {stats ? (
          <View style={s.kpiRow}>
            <ManaMetricTile
              label="Today's bookings"
              value={stats.todayBookings ?? 0}
              hint={`${stats.pendingBookings ?? 0} pending`}
              tone="primary"
              onPress={() => router.push('/home/orders' as never)}
            />
            <ManaMetricTile
              label="Work orders"
              value={stats.activeWorkOrders ?? 0}
              hint="Active jobs"
              tone="warning"
              onPress={() => router.push('/vendor/tabs/work-orders')}
            />
            <ManaMetricTile
              label="Pending"
              value={stats.pendingBookings ?? 0}
              hint="Action needed"
              tone={(stats.pendingBookings ?? 0) > 0 ? 'warning' : 'success'}
            />
          </View>
        ) : null}

        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: {
    paddingTop: 14,
    paddingBottom: 32,
    gap: 16,
  },
  colGap: {
    gap: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...DESIGN_TYPOGRAPHY.titleLg,
  },
  sectionLink: {
    ...DESIGN_TYPOGRAPHY.labelMd,
  },
  orderCard: {
    gap: 12,
  },
  orderHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderTitle: {
    ...DESIGN_TYPOGRAPHY.titleMd,
  },
  orderSub: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    marginTop: 2,
  },
  orderActions: {
    flexDirection: 'row',
    gap: 10,
  },
  groupedCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 60,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    ...DESIGN_TYPOGRAPHY.titleMd,
  },
  tileSub: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    marginTop: 2,
  },
});
