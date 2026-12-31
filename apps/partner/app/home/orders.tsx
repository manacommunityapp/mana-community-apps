import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { vendorService } from '@/services/vendorService';
import { freshVendorService } from '@/services/freshVendorService';

export default function PartnerOrdersScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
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
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Orders &amp; Bookings</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Service requests, work orders &amp; packing queue</Text>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={loadingBookings} onRefresh={onRefresh} tintColor={VENDOR_COLORS.accent} />}
      >
        {(canAccessPortal || canAccessFreshOps) && (
          <TouchableOpacity
            style={[s.banner, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push('/vendor/dispatch' as never)}
          >
            <Ionicons name="qr-code-outline" size={22} color="#6D28D9" />
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Dispatch, Labels &amp; Dual Scan</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>Print paperwork, pair AWB + package QR, and hand over batch</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        )}

        {canAccessFreshOps && (
          <TouchableOpacity
            style={[s.banner, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push('/vendor/fresh/packing-manifest')}
          >
            <Ionicons name="cube-outline" size={22} color="#0284C7" />
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Fresh Fulfilment Queue ({freshDrops.length})</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>Open packing manifest for assigned drops</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        )}

        <View style={s.sectionRow}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Bookings ({bookings.length})</Text>
          {canAccessPortal && (
            <TouchableOpacity onPress={() => router.push('/vendor/tabs/bookings')}>
              <Text style={s.link}>Manage</Text>
            </TouchableOpacity>
          )}
        </View>
        {loadingBookings ? (
          <ActivityIndicator color={VENDOR_COLORS.accent} />
        ) : bookings.length === 0 ? (
          <Text style={[s.empty, { color: palette.textSecondary }]}>No bookings right now.</Text>
        ) : (
          bookings.slice(0, 6).map((b) => (
            <View key={b.id} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{b.service}</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>
                {b.customerName} · {b.flat} · {b.status}
              </Text>
            </View>
          ))
        )}

        <View style={s.sectionRow}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Work Orders ({workOrders.length})</Text>
          {canAccessPortal && (
            <TouchableOpacity onPress={() => router.push('/vendor/tabs/work-orders')}>
              <Text style={s.link}>Open Jobs</Text>
            </TouchableOpacity>
          )}
        </View>
        {workOrders.length === 0 ? (
          <Text style={[s.empty, { color: palette.textSecondary }]}>No active work orders.</Text>
        ) : (
          workOrders.slice(0, 6).map((w) => (
            <View key={w.id} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{w.title}</Text>
              <Text style={[s.meta, { color: palette.textSecondary }]}>
                {w.priority} · {w.status}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  content: { padding: SPACING.md, paddingTop: 4, gap: 10, paddingBottom: 32 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold },
  link: { fontSize: 13, fontFamily: FONTS.semiBold, color: VENDOR_COLORS.accent },
  card: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, gap: 4 },
  cardTitle: { fontSize: 14, fontFamily: FONTS.bold },
  meta: { fontSize: 12, fontFamily: FONTS.regular },
  empty: { fontSize: 13, fontFamily: FONTS.regular, paddingVertical: 8 },
});
