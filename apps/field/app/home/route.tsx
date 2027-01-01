import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { workforceAccessService } from '@/services/workforceAccessService';
import { freshVendorService } from '@/services/freshVendorService';
import { mobilityDriverService } from '@/services/mobilityService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { ManaAppScreen, ManaBadge, ManaCard, ManaStateCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

export default function FieldRouteScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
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
    <ManaAppScreen>
      <ManaTopBar
        title="Route & Stops"
        subtitle="Ordered stops for active trips and deliveries"
        accentColor={APP_ACCENTS.field.accent}
        icon="map"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <OfflineBanner />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {activeTrip ? (
          <ManaCard onPress={() => router.push('/mobility/driver')} style={s.card}>
            <ManaBadge variant="info" label="Active cab trip" icon="car-outline" />
            <Text style={[s.cardTitle, { color: palette.text }]}>Pickup: {activeTrip.pickup?.address}</Text>
            <Text style={[s.sub, { color: palette.textMuted }]}>Dropoff: {activeTrip.destination?.address}</Text>
          </ManaCard>
        ) : null}

        <ManaCard
          variant="accent"
          accentBorderColor={APP_ACCENTS.field.accent}
          onPress={() => router.push('/delivery/field-run' as never)}
          style={s.card}
        >
          <ManaBadge variant="info" label="Load scan & handover" icon="scan-outline" />
          <Text style={[s.cardTitle, { color: palette.text }]}>Open Package Load Scanner &amp; Delivery Proof</Text>
          <Text style={[s.sub, { color: palette.textMuted }]}>Reconcile expected vs scanned parcels before leaving</Text>
        </ManaCard>

        <Text style={[s.sectionTitle, { color: palette.text }]}>Remaining Delivery Stops ({pendingDrops.length})</Text>
        {pendingDrops.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="map-outline"
            title="No pending stops"
            message="Pending delivery stops for your current route will appear here."
          />
        ) : (
          pendingDrops.map((stop, idx) => (
            <ManaCard key={stop.groupId} onPress={() => router.push('/vendor/fresh/delivery-run')} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.cardTitle, { color: palette.text }]}>
                  Stop {idx + 1} · {stop.address || stop.customerName || stop.orderNumber}
                </Text>
                {stop.handoverLocked ? <ManaBadge variant="warning" label="Locked 15m" /> : null}
              </View>
              <Text style={[s.sub, { color: palette.textMuted }]}>
                Slot: {stop.slot || 'Anytime'}
                {stop.cashToCollect != null && stop.cashToCollect > 0 ? ` · Collect ₹${stop.cashToCollect}` : ''}
              </Text>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg, marginTop: 4 },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd, flex: 1 },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm },
});
