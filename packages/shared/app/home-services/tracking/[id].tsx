import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, CONFIG, RADIUS } from '@/constants/config';
import { getAccessTokenSync } from '@/services/apiClient';
import { BOOKING_STATUS_LABEL, canCancelBooking, homeServicesService, MY_BOOKINGS_KEY, type HomeServiceBookingDto } from '@/services/homeServicesService';

/** A photo the technician took. Server files need the resident's sign-in; links from external storage carry their own access. */
function photoSource(url: string) {
  if (/^https?:\/\//.test(url)) return { uri: url };
  const token = getAccessTokenSync();
  return { uri: `${CONFIG.API_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`, headers: token ? { Authorization: `Bearer ${token}` } : undefined };
}

const STEPS: HomeServiceBookingDto['status'][] = ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'];

export default function BookingDetailsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rated, setRated] = useState(0);

  const { data: bookings, isLoading, isError, refetch } = useQuery({
    queryKey: MY_BOOKINGS_KEY,
    queryFn: homeServicesService.getMyBookings,
    // The technician moves the job along, so keep this screen current.
    refetchInterval: 20_000,
  });
  const booking = bookings?.find((b) => b.id === id);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: MY_BOOKINGS_KEY });
  const failed = (err: Error) => Alert.alert('That did not work', err.message);
  const cancel = useMutation({ mutationFn: () => homeServicesService.cancelBooking(id), onSuccess: refresh, onError: failed });
  const newPin = useMutation({ mutationFn: () => homeServicesService.getNewPin(id), onSuccess: refresh, onError: failed });
  const rate = useMutation({
    mutationFn: (stars: number) => homeServicesService.rateBooking(id, stars, undefined, String(booking?.workerId)),
    onSuccess: (_result, stars) => setRated(stars),
    onError: failed,
  });

  const currentStep = booking ? STEPS.indexOf(booking.status) : -1;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.heading}>Booking</Text>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} size="large" color={COLORS.primary} />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load this booking." />
      ) : !booking ? (
        <Text style={s.empty}>This booking was not found.</Text>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          <View style={s.card}>
            <Text style={s.title}>{booking.category.replace(/_/g, ' ')}</Text>
            <Text style={s.meta}>{booking.date} · {booking.timeSlot}</Text>
            <Text style={s.notes}>{booking.issue}</Text>
          </View>

          {!!booking.completionOtp && (
            <View style={s.card}>
              <Text style={s.label}>Your PIN</Text>
              <Text style={s.pin} accessibilityLabel={`Your PIN is ${booking.completionOtp.split('').join(' ')}`}>{booking.completionOtp}</Text>
              <Text style={s.meta}>Tell the technician this PIN only when the work is done. It closes the job.</Text>
              <TouchableOpacity accessibilityRole="button" style={s.link} disabled={newPin.isPending} onPress={() => newPin.mutate()}>
                <Text style={s.linkText}>{newPin.isPending ? 'Getting a new PIN…' : 'Get a new PIN'}</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={s.card}>
            <Text style={s.label}>Technician</Text>
            <Text style={s.title}>{booking.providerName}</Text>
            {!!booking.phone && (
              <TouchableOpacity accessibilityRole="button" style={s.primary} onPress={() => void Linking.openURL(`tel:${booking.phone}`)}>
                <Text style={s.primaryText}>Call</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={s.card}>
            <Text style={s.label}>Status</Text>
            {currentStep < 0 ? (
              <Text style={s.title}>{BOOKING_STATUS_LABEL[booking.status]}</Text>
            ) : STEPS.map((step, index) => (
              <View key={step} style={s.step}>
                <Ionicons
                  name={index <= currentStep ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={index <= currentStep ? COLORS.success : COLORS.textMuted}
                />
                <Text style={[s.stepText, index === currentStep && s.stepNow]}>{BOOKING_STATUS_LABEL[step]}</Text>
              </View>
            ))}
          </View>

          {(booking.beforePhotoUrl || booking.afterPhotoUrl) && (
            <View style={s.card}>
              <Text style={s.label}>Photos of the work</Text>
              <View style={s.photos}>
                {[['Before', booking.beforePhotoUrl], ['After', booking.afterPhotoUrl]].map(([label, url]) =>
                  url ? (
                    <View key={label} style={s.photo}>
                      <Image source={photoSource(url)} style={s.photoImage} resizeMode="cover" accessibilityLabel={`${label} photo of the work`} />
                      <Text style={s.photoLabel}>{label}</Text>
                    </View>
                  ) : null,
                )}
              </View>
            </View>
          )}

          {booking.status === 'COMPLETED' && (
            <View style={s.card}>
              <Text style={s.label}>{rated ? 'Thank you for your rating' : 'Rate this service'}</Text>
              <View style={s.stars}>
                {[1, 2, 3, 4, 5].map((stars) => (
                  <TouchableOpacity
                    key={stars}
                    accessibilityRole="button"
                    accessibilityLabel={`${stars} out of 5`}
                    style={s.star}
                    disabled={rated > 0 || rate.isPending}
                    onPress={() => rate.mutate(stars)}
                  >
                    <Ionicons name={stars <= rated ? 'star' : 'star-outline'} size={28} color="#D97706" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {canCancelBooking(booking) && (
            <TouchableOpacity
              accessibilityRole="button"
              style={s.link}
              disabled={cancel.isPending}
              onPress={() => Alert.alert('Cancel this booking?', undefined, [
                { text: 'Keep it', style: 'cancel' },
                { text: 'Cancel booking', style: 'destructive', onPress: () => cancel.mutate() },
              ])}
            >
              <Text style={[s.linkText, s.danger]}>Cancel booking</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  loading: { marginTop: 48 },
  photos: { flexDirection: 'row', gap: 12, marginTop: 8 },
  photo: { flex: 1, gap: 4 },
  photoImage: { width: '100%', aspectRatio: 1, borderRadius: RADIUS.md, backgroundColor: COLORS.background },
  photoLabel: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  content: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted, marginBottom: 4 },
  meta: { fontSize: 13, lineHeight: 19, color: COLORS.textMuted, marginTop: 2 },
  notes: { fontSize: 14, lineHeight: 20, color: COLORS.text, marginTop: 8 },
  pin: { fontSize: 32, fontWeight: '800', letterSpacing: 6, color: COLORS.text, marginVertical: 4 },
  primary: { minHeight: 48, marginTop: 12, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  primaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 },
  linkText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  danger: { color: COLORS.error },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  stepText: { fontSize: 15, color: COLORS.textMuted },
  stepNow: { fontWeight: '700', color: COLORS.text },
  stars: { flexDirection: 'row' },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48 },
});
