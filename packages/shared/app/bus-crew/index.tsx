import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import { busCrewService } from '@/services/busCrewService';

const STATUS_LABEL: Record<string, string> = {
  EN_ROUTE_SCHOOL: 'On the way to school',
  EN_ROUTE_HOME: 'On the way home',
  AT_GATE: 'Reached school',
  COMPLETED: 'Trip finished',
  IDLE: 'Not running',
};

export default function BusCrewHome() {
  const router = useRouter();
  const buses = useQuery({ queryKey: ['bus-crew'], queryFn: busCrewService.myBuses });

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'School bus', headerBackTitle: 'Back' }} />
      <ScrollView
        style={s.container}
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={buses.isRefetching} onRefresh={() => { void buses.refetch(); }} />}
      >
        {buses.isLoading ? (
          <View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
        ) : buses.isError ? (
          <View style={s.center}><Text style={s.sub}>Couldn't load your buses. Pull down to try again.</Text></View>
        ) : (buses.data ?? []).length === 0 ? (
          <View style={s.center}>
            <Ionicons name="bus-outline" size={40} color={COLORS.textSecondary} />
            <Text style={s.title}>No school bus assigned to you</Text>
            <Text style={s.sub}>
              Ask the society to add this account's mobile number as the bus's driver or attendant phone.
            </Text>
          </View>
        ) : (
          (buses.data ?? []).map((b) => (
            <TouchableOpacity key={b.id} style={s.card} onPress={() => router.push(`/bus-crew/${b.id}` as never)}>
              <Ionicons name="bus" size={28} color={COLORS.primary} />
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{b.busNumber} · {b.schoolName}</Text>
                <Text style={s.cardSub}>{b.routeName} · {STATUS_LABEL[b.status ?? 'IDLE'] ?? b.status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 48 },
  center: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.sm, ...SHADOWS.sm },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  sub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
  cardSub: { fontSize: 13, color: COLORS.textSecondary },
});
