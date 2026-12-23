import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SPACING } from '@/constants/config';
import { workforceAccessService } from '@/services/workforceAccessService';
import { mobilityDriverService } from '@/services/mobilityService';
import { freshVendorService } from '@/services/freshVendorService';

export default function FieldEarningsScreen() {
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
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>Field Earnings</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Driver payouts &amp; cash-on-delivery reconciliation</Text>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {loadingDriver ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : driverEarnings ? (
          <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Cab Earnings Summary</Text>
            <Text style={[s.metric, { color: '#059669' }]}>₹{driverEarnings.todayEarnings.toLocaleString()}</Text>
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              {driverEarnings.totalTrips} total trips · Month ₹{driverEarnings.monthEarnings.toLocaleString()} · Pending ₹{driverEarnings.pendingSettlement.toLocaleString()}
            </Text>
            <TouchableOpacity style={s.btn} onPress={() => router.push('/mobility/driver')}>
              <Text style={s.btnText}>Open Driver Console</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Driver Account</Text>
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              Complete driver onboarding if you also operate cab or bike rides.
            </Text>
            <TouchableOpacity style={s.btn} onPress={() => router.push('/mobility/driver/onboard')}>
              <Text style={s.btnText}>Driver Onboarding</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[s.cardTitle, { color: palette.text }]}>Fresh Cash-on-Delivery Due</Text>
          <Text style={[s.metric, { color: COLORS.primary }]}>₹{codToCollect.toLocaleString()}</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            Pending across {deliveries.filter((d) => d.status !== 'DELIVERED').length} active delivery stops
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: SPACING.md, paddingVertical: 12 },
  title: { fontSize: 20, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  content: { padding: SPACING.md, paddingTop: 4, gap: 12, paddingBottom: 32 },
  card: { padding: 16, borderRadius: RADIUS.lg, borderWidth: 1, gap: 6 },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  metric: { fontSize: 26, fontFamily: FONTS.bold, marginTop: 2 },
  btn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontFamily: FONTS.bold },
});
