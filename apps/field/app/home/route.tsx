import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SPACING } from '@/constants/config';
import { workforceAccessService } from '@/services/workforceAccessService';
import { freshVendorService } from '@/services/freshVendorService';
import { mobilityDriverService } from '@/services/mobilityService';

export default function FieldRouteScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { user } = useAuth();

  const { data: access } = useQuery({
    queryKey: ['field-workforce-access', user?.id],
    queryFn: () => workforceAccessService.getMyAccess().catch(() => null),
    enabled: Boolean(user?.id),
  });

  const canDeliver = Boolean(
    access?.derivedCapabilities.includes('FIELD_DELIVERY') ||
      access?.derivedCapabilities.includes('DELIVERY_STAFF'),
  );

  const { data: deliveries = [] } = useQuery({
    queryKey: ['field-route-deliveries'],
    queryFn: () => freshVendorService.getMyDeliveries().catch(() => []),
    enabled: canDeliver,
  });

  const { data: activeTrip } = useQuery({
    queryKey: ['field-route-trip'],
    queryFn: () => mobilityDriverService.getActiveTrip().catch(() => null),
    enabled: Boolean(access?.hasDriverProfile),
  });

  const pendingDrops = deliveries.filter((d) => d.status !== 'DELIVERED');

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Route &amp; Stops</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Ordered stops for active trips and deliveries</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {activeTrip && (
          <TouchableOpacity
            style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push('/mobility/driver')}
          >
            <Text style={[s.badge, { color: COLORS.primary }]}>ACTIVE CAB TRIP</Text>
            <Text style={[s.cardTitle, { color: palette.text }]}>Pickup: {activeTrip.pickup?.address}</Text>
            <Text style={[s.sub, { color: palette.textSecondary }]}>Dropoff: {activeTrip.destination?.address}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[s.card, { backgroundColor: palette.surface, borderColor: '#0284C7' }]}
          onPress={() => router.push('/delivery/field-run' as never)}
        >
          <Text style={[s.badge, { color: '#0284C7' }]}>LOAD SCAN &amp; HANDOVER</Text>
          <Text style={[s.cardTitle, { color: palette.text }]}>Open Package Load Scanner &amp; Delivery Proof</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>Reconcile expected vs scanned parcels before leaving</Text>
        </TouchableOpacity>

        <Text style={[s.sectionTitle, { color: palette.text }]}>Remaining Delivery Stops ({pendingDrops.length})</Text>
        {pendingDrops.length === 0 ? (
          <Text style={[s.empty, { color: palette.textSecondary }]}>No pending delivery stops on your route.</Text>
        ) : (
          pendingDrops.map((stop, idx) => (
            <TouchableOpacity
              key={stop.groupId}
              style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              onPress={() => router.push('/vendor/fresh/delivery-run')}
            >
              <Text style={[s.cardTitle, { color: palette.text }]}>
                Stop {idx + 1} · {stop.address || stop.customerName || stop.orderNumber}
              </Text>
              <Text style={[s.sub, { color: palette.textSecondary }]}>
                Slot: {stop.slot || 'Anytime'}
                {stop.cashToCollect != null && stop.cashToCollect > 0 ? ` · Collect ₹${stop.cashToCollect}` : ''}
                {stop.handoverLocked ? ' · Locked for 15 min' : ''}
              </Text>
            </TouchableOpacity>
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
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold, marginTop: 6 },
  badge: { fontSize: 10, fontFamily: FONTS.bold },
  card: { padding: 14, borderRadius: RADIUS.lg, borderWidth: 1, gap: 4 },
  cardTitle: { fontSize: 14, fontFamily: FONTS.bold },
  empty: { fontSize: 13, fontFamily: FONTS.regular, paddingVertical: 8 },
});
