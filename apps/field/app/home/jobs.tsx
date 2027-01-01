import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { workforceAccessService } from '@/services/workforceAccessService';
import { freshVendorService } from '@/services/freshVendorService';
import { homeServicesService } from '@/services/homeServicesService';
import { mobilityDriverService } from '@/services/mobilityService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import {
  ManaAppScreen,
  ManaBadge,
  ManaCard,
  ManaSkeletonCard,
  ManaStateCard,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function FieldJobsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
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
  const linkColor = isDark ? palette.primary : APP_ACCENTS.field.accent;

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="My Jobs"
        subtitle="Rides, deliveries & service visits"
        accentColor={APP_ACCENTS.field.accent}
        icon="briefcase"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={APP_ACCENTS.field.accent} />}
      >
        {activeTrip ? (
          <ManaCard
            variant="accent"
            accentBorderColor={APP_ACCENTS.field.accent}
            onPress={() => router.push('/mobility/driver')}
            style={s.card}
          >
            <View style={s.rowBetween}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Active Ride</Text>
              <ManaBadge variant="info" label={activeTrip.status} />
            </View>
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              {activeTrip.pickup?.address} → {activeTrip.destination?.address}
            </Text>
          </ManaCard>
        ) : null}

        <View style={s.rowHead}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Deliveries ({deliveries.length})</Text>
          {canDeliver ? (
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <TouchableOpacity onPress={() => router.push('/delivery/field-run' as never)}>
                <Text style={[s.link, { color: linkColor }]}>Load Scan</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/vendor/fresh/delivery-run')}>
                <Text style={[s.link, { color: linkColor }]}>Open Run</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {loadingDeliveries ? (
          <ManaSkeletonCard />
        ) : deliveries.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="bicycle-outline"
            title="No assigned deliveries"
            message="Deliveries assigned to your shift will appear here."
          />
        ) : (
          deliveries.slice(0, 6).map((d) => (
            <ManaCard key={d.groupId} onPress={() => router.push('/vendor/fresh/delivery-run')} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.cardTitle, { color: palette.text }]}>
                  {d.orderNumber} · {d.customerName || 'Resident'}
                </Text>
                <ManaBadge variant={d.status === 'DELIVERED' ? 'success' : 'warning'} label={d.status} />
              </View>
              <Text style={[s.sub, { color: palette.textMuted }]}>{d.address || 'Address pending'}</Text>
            </ManaCard>
          ))
        )}

        <View style={s.rowHead}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Service Visits ({techJobs.length})</Text>
          <TouchableOpacity onPress={() => router.push('/home-services/provider-deck')}>
            <Text style={[s.link, { color: linkColor }]}>Open Deck</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ManaSkeletonCard />
        ) : techJobs.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="construct-outline"
            title="No service visits"
            message="Assigned home service technician visits appear here."
          />
        ) : (
          techJobs.slice(0, 6).map((j) => (
            <ManaCard key={j.id} onPress={() => router.push('/home-services/provider-deck')} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.cardTitle, { color: palette.text }]} numberOfLines={1}>
                  {j.category || j.issue || `Job #${j.id}`}
                </Text>
                <ManaBadge variant="info" label={j.status} />
              </View>
              <Text style={[s.sub, { color: palette.textMuted }]}>{j.flat || 'Community visit'}</Text>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { ...DESIGN_TYPOGRAPHY.labelMd },
  card: { gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd, flex: 1 },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm },
});
