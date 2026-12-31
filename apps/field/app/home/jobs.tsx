import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SPACING } from '@/constants/config';
import { workforceAccessService } from '@/services/workforceAccessService';
import { freshVendorService } from '@/services/freshVendorService';
import { homeServicesService } from '@/services/homeServicesService';
import { mobilityDriverService } from '@/services/mobilityService';

export default function FieldJobsScreen() {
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

  const { data: deliveries = [], isLoading: loadingDeliveries, refetch: refetchDeliveries } = useQuery({
    queryKey: ['field-jobs-deliveries'],
    queryFn: () => freshVendorService.getMyDeliveries().catch(() => []),
    enabled: canDeliver,
  });

  const { data: techJobs = [], isLoading: loadingJobs, refetch: refetchJobs } = useQuery({
    queryKey: ['field-jobs-tech'],
    queryFn: () => homeServicesService.getAssignedJobs().catch(() => []),
    enabled: Boolean(access?.hasTechnicianProfile),
  });

  const { data: activeTrip, refetch: refetchTrip } = useQuery({
    queryKey: ['field-jobs-trip'],
    queryFn: () => mobilityDriverService.getActiveTrip().catch(() => null),
    enabled: Boolean(access?.hasDriverProfile),
  });

  const refresh = () => {
    void Promise.all([refetchDeliveries(), refetchJobs(), refetchTrip()]);
  };

  const loading = loadingDeliveries || loadingJobs;

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={s.header}>
        <Text style={[s.title, { color: palette.text }]}>My Jobs</Text>
        <Text style={[s.sub, { color: palette.textSecondary }]}>Server-assigned rides, deliveries &amp; visits</Text>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={COLORS.primary} />}
      >
        {activeTrip && (
          <TouchableOpacity
            style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => router.push('/mobility/driver')}
          >
            <Text style={[s.cardTitle, { color: palette.text }]}>Active Ride · {activeTrip.status}</Text>
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              {activeTrip.pickup?.address} → {activeTrip.destination?.address}
            </Text>
          </TouchableOpacity>
        )}

        <View style={s.rowHead}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Deliveries ({deliveries.length})</Text>
          {canDeliver && (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity onPress={() => router.push('/delivery/field-run' as never)}>
                <Text style={s.link}>Load Scan</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/vendor/fresh/delivery-run')}>
                <Text style={s.link}>Open Run</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        {deliveries.length === 0 ? (
          <Text style={[s.empty, { color: palette.textSecondary }]}>No assigned deliveries.</Text>
        ) : (
          deliveries.slice(0, 6).map((d) => (
            <TouchableOpacity
              key={d.groupId}
              style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              onPress={() => router.push('/vendor/fresh/delivery-run')}
            >
              <Text style={[s.cardTitle, { color: palette.text }]}>
                {d.orderNumber} · {d.customerName || 'Resident'}
              </Text>
              <Text style={[s.sub, { color: palette.textSecondary }]}>
                {d.address || 'Address pending'} · {d.status}
              </Text>
            </TouchableOpacity>
          ))
        )}

        <View style={s.rowHead}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Service Visits ({techJobs.length})</Text>
          <TouchableOpacity onPress={() => router.push('/home-services/provider-deck')}>
            <Text style={s.link}>Open Deck</Text>
          </TouchableOpacity>
        </View>
        {loading ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : techJobs.length === 0 ? (
          <Text style={[s.empty, { color: palette.textSecondary }]}>No assigned technician visits.</Text>
        ) : (
          techJobs.slice(0, 6).map((j) => (
            <TouchableOpacity
              key={j.id}
              style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              onPress={() => router.push('/home-services/provider-deck')}
            >
              <Text style={[s.cardTitle, { color: palette.text }]}>{j.category}</Text>
              <Text style={[s.sub, { color: palette.textSecondary }]}>
                {j.flat || j.providerName || 'Visit'} · {j.timeSlot} · {j.status}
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
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  sectionTitle: { fontSize: 15, fontFamily: FONTS.bold },
  link: { fontSize: 13, fontFamily: FONTS.semiBold, color: COLORS.primary },
  card: { padding: 14, borderRadius: RADIUS.lg, borderWidth: 1, gap: 4 },
  cardTitle: { fontSize: 14, fontFamily: FONTS.bold },
  empty: { fontSize: 13, fontFamily: FONTS.regular, paddingVertical: 6 },
});
