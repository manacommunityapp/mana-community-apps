import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Linking, RefreshControl } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import {
  busCrewService,
  tripProgress,
  type BusTripDirection,
  type CrewBus,
  type CrewChild,
  type CrewMark,
} from '@/services/busCrewService';
import { startBusLocationSharing, stopBusLocationSharing } from '@/services/busLocationTask';

const CHILD_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  EXPECTED: { label: 'Waiting', color: '#D97706', bg: '#FEF3C7' },
  ON_BOARD: { label: 'On bus', color: '#2563EB', bg: '#DBEAFE' },
  DROPPED: { label: 'Dropped', color: '#059669', bg: '#D1FAE5' },
  ABSENT: { label: 'Absent', color: '#6B7280', bg: '#F3F4F6' },
};

const errorText = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

export default function BusCrewTrip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const busId = Number(id);
  const queryClient = useQueryClient();
  const busQuery = useQuery({ queryKey: ['bus-crew', busId], queryFn: () => busCrewService.bus(busId), enabled: Number.isFinite(busId) });
  const [locationState, setLocationState] = useState<'off' | 'sharing' | 'background' | 'denied'>('off');
  const [lastShared, setLastShared] = useState<string | null>(null);

  const bus = busQuery.data;
  const running = Boolean(bus?.tripDirection);

  const apply = (next: CrewBus) => {
    queryClient.setQueryData(['bus-crew', busId], next);
    queryClient.invalidateQueries({ queryKey: ['bus-crew'], exact: true });
  };

  const start = useMutation({
    mutationFn: (direction: BusTripDirection) => busCrewService.startTrip(busId, direction),
    onSuccess: apply,
    onError: (e) => Alert.alert('Could not start the trip', errorText(e, 'Please try again.')),
  });
  const end = useMutation({
    mutationFn: () => busCrewService.endTrip(busId),
    onSuccess: apply,
    onError: (e) => Alert.alert('Could not finish the trip', errorText(e, 'Please try again.')),
  });
  const mark = useMutation({
    mutationFn: ({ childId, action }: { childId: number; action: CrewMark }) => busCrewService.mark(busId, childId, action),
    onSuccess: apply,
    onError: (e) => Alert.alert('Not saved', errorText(e, 'Please try again.')),
  });

  // Share the bus position while a trip runs, so parents can follow it.
  const loaded = Boolean(bus);
  useEffect(() => {
    if (!loaded || !Number.isFinite(busId)) return;
    if (!running) {
      setLocationState('off');
      void stopBusLocationSharing();
      return;
    }
    let disposed = false;
    let sub: Location.LocationSubscription | undefined;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (disposed) return;
      if (status !== 'granted') {
        setLocationState('denied');
        return;
      }
      // Keeps sharing with the screen off or another app open, until the trip is finished.
      const background = await startBusLocationSharing(busId);
      if (disposed) return;
      setLocationState(background ? 'background' : 'sharing');
      const send = (c: Location.LocationObjectCoords) =>
        busCrewService
          .shareLocation(busId, {
            lat: c.latitude,
            lng: c.longitude,
            speedKmph: c.speed != null && c.speed >= 0 ? Math.round(c.speed * 3.6) : undefined,
          })
          .then(() => !disposed && setLastShared(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })))
          .catch(() => undefined);
      try {
        const now = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!disposed) await send(now.coords);
      } catch {
        // The watch below keeps trying.
      }
      if (disposed || background) return;
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 50 },
        ({ coords }) => { void send(coords); },
      );
      if (disposed) sub.remove();
    })();
    return () => {
      disposed = true;
      sub?.remove();
    };
  }, [loaded, running, busId]);

  if (busQuery.isLoading) {
    return <View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }
  if (busQuery.isError || !bus) {
    return (
      <View style={s.center}>
        <Stack.Screen options={{ headerShown: true, title: 'School bus' }} />
        <Text style={s.title}>This bus isn't available</Text>
        <Text style={s.sub}>{errorText(busQuery.error, 'It may not be assigned to you.')}</Text>
      </View>
    );
  }

  const progress = tripProgress(bus);
  const toSchool = bus.tripDirection === 'TO_SCHOOL';
  const busy = start.isPending || end.isPending || mark.isPending;

  const confirmMark = (child: CrewChild, action: CrewMark) => {
    if (action === 'absent') {
      Alert.alert(`Mark ${child.name} absent?`, 'Their parent will be told the child did not board.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark absent', style: 'destructive', onPress: () => mark.mutate({ childId: child.id, action }) },
      ]);
      return;
    }
    mark.mutate({ childId: child.id, action });
  };

  const finish = () => {
    const pending = toSchool ? progress.onBoard + progress.waiting : progress.onBoard;
    Alert.alert(
      'Finish this trip?',
      pending > 0 ? `${pending} child${pending === 1 ? ' is' : 'ren are'} not marked dropped yet.` : 'All children are marked.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Finish', onPress: () => end.mutate() }],
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: bus.busNumber, headerBackTitle: 'Back' }} />
      <ScrollView
        style={s.container}
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={busQuery.isRefetching} onRefresh={() => { void busQuery.refetch(); }} />}
      >
        <View style={s.card}>
          <Text style={s.title}>{bus.schoolName}</Text>
          <Text style={s.meta}>{bus.routeName} · Pickup {bus.morningPickupTime || '—'} · Drop {bus.afternoonDropTime || '—'}</Text>
          {running ? (
            <>
              <Text style={s.running}>{toSchool ? 'Trip to school running' : 'Trip home running'}</Text>
              <Text style={s.meta}>
                {progress.onBoard} on bus · {progress.dropped} dropped · {progress.waiting} waiting · {progress.absent} absent
              </Text>
              <Text style={[s.meta, locationState === 'denied' && { color: COLORS.error }]}>
                {locationState === 'background'
                  ? `Sharing location with parents, also with the screen off${lastShared ? ` · last ${lastShared}` : ''}`
                  : locationState === 'sharing'
                  ? `Sharing location with parents while this screen is open${lastShared ? ` · last ${lastShared}` : ''}`
                  : locationState === 'denied'
                    ? 'Location is off. Allow location so parents can follow the bus.'
                    : 'Starting location…'}
              </Text>
              <TouchableOpacity style={[s.secondaryBtn, busy && s.disabled]} disabled={busy} onPress={finish}>
                <Text style={s.secondaryBtnText}>Finish trip</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={s.row}>
              <TouchableOpacity style={[s.primaryBtn, busy && s.disabled]} disabled={busy} onPress={() => start.mutate('TO_SCHOOL')}>
                <Text style={s.primaryBtnText}>Start trip to school</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.primaryBtn, busy && s.disabled]} disabled={busy} onPress={() => start.mutate('FROM_SCHOOL')}>
                <Text style={s.primaryBtnText}>Start trip home</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <Text style={s.section}>Children ({bus.children.length})</Text>
        {bus.children.map((child) => {
          const meta = child.status ? CHILD_STATUS[child.status] : null;
          return (
            <View key={child.id} style={s.card}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={s.childName}>{child.name}{child.grade ? ` · ${child.grade}` : ''}</Text>
                  <Text style={s.meta}>Stop: {child.stopName || '—'}</Text>
                  {child.pickedUpAt ? <Text style={s.meta}>Boarded {child.pickedUpAt}{child.droppedOffAt ? ` · Dropped ${child.droppedOffAt}` : ''}</Text> : null}
                </View>
                {meta ? <Text style={[s.badge, { color: meta.color, backgroundColor: meta.bg }]}>{meta.label}</Text> : null}
              </View>
              {running && (
                <View style={s.row}>
                  {(child.status === 'EXPECTED' || child.status === 'ABSENT') && (
                    <TouchableOpacity style={[s.actionBtn, busy && s.disabled]} disabled={busy} onPress={() => confirmMark(child, 'board')}>
                      <Ionicons name="log-in-outline" size={16} color="#fff" />
                      <Text style={s.actionText}>Boarded</Text>
                    </TouchableOpacity>
                  )}
                  {child.status === 'ON_BOARD' && (
                    <TouchableOpacity style={[s.actionBtn, { backgroundColor: COLORS.success }, busy && s.disabled]} disabled={busy} onPress={() => confirmMark(child, 'drop')}>
                      <Ionicons name="log-out-outline" size={16} color="#fff" />
                      <Text style={s.actionText}>{toSchool ? 'At school' : 'Dropped'}</Text>
                    </TouchableOpacity>
                  )}
                  {child.status === 'EXPECTED' && (
                    <TouchableOpacity style={[s.ghostBtn, busy && s.disabled]} disabled={busy} onPress={() => confirmMark(child, 'absent')}>
                      <Text style={s.ghostText}>Absent</Text>
                    </TouchableOpacity>
                  )}
                  {child.parentPhone ? (
                    <TouchableOpacity style={s.ghostBtn} onPress={() => Linking.openURL(`tel:${child.parentPhone}`)}>
                      <Ionicons name="call-outline" size={16} color={COLORS.primary} />
                      <Text style={s.ghostText}>Parent</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 8, backgroundColor: COLORS.background },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.sm, gap: 4, ...SHADOWS.sm },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
  meta: { fontSize: 13, color: COLORS.textSecondary },
  running: { fontSize: 15, fontWeight: '700', color: COLORS.primary, marginTop: 6 },
  section: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginVertical: SPACING.sm },
  row: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  childName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  badge: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  primaryBtn: { flex: 1, backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700' },
  secondaryBtn: { marginTop: 8, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingVertical: 10, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.text, fontWeight: '600' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 8, paddingHorizontal: 14 },
  actionText: { color: '#fff', fontWeight: '700' },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingVertical: 8, paddingHorizontal: 14 },
  ghostText: { color: COLORS.primary, fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
