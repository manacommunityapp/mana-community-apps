import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { workforceAccessService } from '@/services/workforceAccessService';
import { mobilityDriverService } from '@/services/mobilityService';
import { freshVendorService } from '@/services/freshVendorService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import {
  ManaAppScreen,
  ManaButton,
  ManaCard,
  ManaSkeletonCard,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function FieldEarningsScreen() {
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

  const { data: driverEarnings, isLoading: loadingDriver } = useQuery({
    queryKey: ['field-driver-earnings'],
    queryFn: () => mobilityDriverService.getEarnings().catch(() => null),
    enabled: Boolean(access?.hasDriverProfile),
  });

  const { data: deliveries = [] } = useQuery({
    queryKey: ['field-earnings-deliveries'],
    queryFn: () => freshVendorService.getMyDeliveries().catch(() => []),
    enabled: canDeliver,
  });

  const codToCollect = deliveries
    .filter((d) => d.status !== 'DELIVERED' && d.cashToCollect != null)
    .reduce((sum, d) => sum + (d.cashToCollect ?? 0), 0);

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Field Earnings"
        subtitle="Driver payouts & cash-on-delivery"
        accentColor={APP_ACCENTS.field.accent}
        icon="wallet"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <OfflineBanner />

      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {loadingDriver ? (
          <ManaSkeletonCard />
        ) : driverEarnings ? (
          <ManaCard style={s.card}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Cab Earnings Summary</Text>
            <Text style={[s.metric, { color: palette.success }]}>
              ₹{driverEarnings.todayEarnings.toLocaleString('en-IN')}
            </Text>
            <Text style={[s.sub, { color: palette.textMuted }]}>
              {driverEarnings.totalTrips} total trips · Month ₹{driverEarnings.monthEarnings.toLocaleString('en-IN')} · Pending ₹{driverEarnings.pendingSettlement.toLocaleString('en-IN')}
            </Text>
            <ManaButton
              label="Open Driver Console"
              accentColor={APP_ACCENTS.field.accent}
              onPress={() => router.push('/mobility/driver')}
              fullWidth
            />
          </ManaCard>
        ) : (
          <ManaCard style={s.card}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Driver Account</Text>
            <Text style={[s.sub, { color: palette.textMuted }]}>
              Complete driver onboarding if you also operate cab or bike rides.
            </Text>
            <ManaButton
              label="Driver Onboarding"
              accentColor={APP_ACCENTS.field.accent}
              onPress={() => router.push('/mobility/driver/onboard')}
              fullWidth
            />
          </ManaCard>
        )}

        <ManaCard style={s.card}>
          <Text style={[s.cardTitle, { color: palette.text }]}>Fresh Cash-on-Delivery Due</Text>
          <Text style={[s.metric, { color: palette.primary }]}>₹{codToCollect.toLocaleString('en-IN')}</Text>
          <Text style={[s.sub, { color: palette.textMuted }]}>
            Pending across {deliveries.filter((d) => d.status !== 'DELIVERED').length} active delivery stops
          </Text>
        </ManaCard>
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 12, paddingBottom: 32 },
  card: { gap: 8 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  metric: {
    ...DESIGN_TYPOGRAPHY.displayLg,
    fontVariant: ['tabular-nums'],
  },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm },
});
