import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { vendorService } from '@/services/vendorService';
import { freshVendorService } from '@/services/freshVendorService';
import {
  ManaAppScreen,
  ManaBadge,
  ManaCard,
  ManaSkeletonCard,
  ManaStateCard,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function PartnerOrdersScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { canAccessPortal, canAccessFreshOps } = useVendorAccess();

  const { data: bookings = [], isLoading: loadingBookings, refetch: refetchBookings } = useQuery({
    queryKey: ['partner-orders-bookings'],
    queryFn: () => vendorService.getBookings().catch(() => []),
    enabled: canAccessPortal,
  });

  const { data: workOrders = [], refetch: refetchWorkOrders } = useQuery({
    queryKey: ['partner-orders-work'],
    queryFn: () => vendorService.getWorkOrders().catch(() => []),
    enabled: canAccessPortal,
  });

  const { data: freshDrops = [], refetch: refetchFresh } = useQuery({
    queryKey: ['partner-orders-fresh'],
    queryFn: () => freshVendorService.getMyDeliveries().catch(() => []),
    enabled: canAccessFreshOps,
  });

  const onRefresh = () => {
    void Promise.all([refetchBookings(), refetchWorkOrders(), refetchFresh()]);
  };

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Orders & Bookings"
        subtitle="Service requests, work orders & packing queue"
        accentColor={APP_ACCENTS.partner.accent}
        icon="receipt"
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={loadingBookings} onRefresh={onRefresh} tintColor={APP_ACCENTS.partner.accent} />}
      >
        {(canAccessPortal || canAccessFreshOps) ? (
          <ManaCard onPress={() => router.push('/vendor/dispatch' as never)} style={s.banner}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.partner.accentLight }]}>
              <Ionicons name="qr-code-outline" size={20} color={APP_ACCENTS.partner.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Dispatch, Labels &amp; Dual Scan</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>Print paperwork, pair AWB + package QR, and hand over batch</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ) : null}

        {canAccessFreshOps ? (
          <ManaCard onPress={() => router.push('/vendor/fresh/packing-manifest')} style={s.banner}>
            <View style={[s.iconBox, { backgroundColor: palette.infoLight }]}>
              <Ionicons name="cube-outline" size={20} color={palette.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Fresh Fulfilment Queue ({freshDrops.length})</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>Open packing manifest for assigned drops</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ) : null}

        <View style={s.sectionRow}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Bookings ({bookings.length})</Text>
          {canAccessPortal ? (
            <TouchableOpacity onPress={() => router.push('/vendor/tabs/bookings')}>
              <Text style={[s.link, { color: isDark ? palette.primary : APP_ACCENTS.partner.accent }]}>Manage</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {loadingBookings ? (
          <ManaSkeletonCard />
        ) : bookings.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="receipt-outline"
            title="No bookings right now"
            message="Customer service and product bookings will appear here."
          />
        ) : (
          bookings.slice(0, 6).map((b) => (
            <ManaCard key={b.id} style={s.rowCard} onPress={() => router.push('/vendor/tabs/bookings')}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: palette.text }]}>{b.service}</Text>
                  <Text style={[s.meta, { color: palette.textMuted }]}>{b.customerName} · {b.flat}</Text>
                </View>
                <ManaBadge
                  variant={b.status === 'CONFIRMED' ? 'success' : b.status === 'PENDING' ? 'warning' : 'neutral'}
                  label={b.status}
                />
              </View>
            </ManaCard>
          ))
        )}

        <View style={s.sectionRow}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Work Orders ({workOrders.length})</Text>
          {canAccessPortal ? (
            <TouchableOpacity onPress={() => router.push('/vendor/tabs/work-orders')}>
              <Text style={[s.link, { color: isDark ? palette.primary : APP_ACCENTS.partner.accent }]}>Open Jobs</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {workOrders.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="construct-outline"
            title="No active work orders"
            message="Assigned society maintenance work orders appear here."
          />
        ) : (
          workOrders.slice(0, 6).map((w) => (
            <ManaCard key={w.id} style={s.rowCard} onPress={() => router.push('/vendor/tabs/work-orders')}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: palette.text }]}>{w.title}</Text>
                  <Text style={[s.meta, { color: palette.textMuted }]}>{w.priority}</Text>
                </View>
                <ManaBadge variant={w.status === 'COMPLETED' ? 'success' : 'info'} label={w.status} />
              </View>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { ...DESIGN_TYPOGRAPHY.labelMd },
  rowCard: { gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
