import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { BOOKING_STATUS_LABEL, homeServicesService, MY_BOOKINGS_KEY, type HomeServiceBookingDto } from '@/services/homeServicesService';

export default function BookingsScreen() {
  const router = useRouter();
  const { data: bookings = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: MY_BOOKINGS_KEY,
    queryFn: homeServicesService.getMyBookings,
  });

  if (isLoading) return <ActivityIndicator style={s.loading} size="large" color={COLORS.primary} />;
  if (isError) return <LoadFailed onRetry={() => void refetch()} message="Could not load your bookings." />;

  const renderBooking = ({ item }: { item: HomeServiceBookingDto }) => (
    <TouchableOpacity accessibilityRole="button" style={s.card} onPress={() => router.push(`/home-services/tracking/${item.id}`)}>
      <View style={s.grow}>
        <Text style={s.title}>{item.category.replace(/_/g, ' ')}</Text>
        <Text style={s.meta}>{item.providerName}</Text>
        <Text style={s.meta}>{item.date} · {item.timeSlot}</Text>
        <Text style={s.status}>{BOOKING_STATUS_LABEL[item.status]}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
    </TouchableOpacity>
  );

  return (
    <FlatList
      style={s.container}
      data={bookings}
      keyExtractor={(b) => b.id}
      renderItem={renderBooking}
      contentContainerStyle={s.list}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      ListEmptyComponent={<Text style={s.empty}>No bookings yet</Text>}
    />
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  grow: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  status: { fontSize: 13, fontWeight: '700', color: COLORS.primary, marginTop: 6 },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48 },
});
