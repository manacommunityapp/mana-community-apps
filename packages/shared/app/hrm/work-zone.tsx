import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { hrmService } from '@/services/hrmService';
import { COLORS, RADIUS } from '@/constants/config';

const RADII = [50, 100, 200, 500];

/**
 * Society admins stand at the site and set the circle staff must be inside to check in with their phone.
 * Gate devices are not limited by it.
 */
export default function WorkZoneScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const zone = useQuery({ queryKey: ['hrm', 'work-zone'], queryFn: hrmService.getWorkZone });
  const [radius, setRadius] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const save = useMutation({
    mutationFn: hrmService.setWorkZone,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hrm'] });
      Alert.alert('Work zone saved', 'Staff now need to be inside this circle to check in from their phone.');
    },
    onError: (err: any) => Alert.alert('Not saved', err?.response?.data?.message || err?.message || 'Please try again.'),
  });

  const current = zone.data;
  const isSet = current?.latitude != null && current?.longitude != null && current?.radiusMeters != null;
  const chosen = radius ?? current?.radiusMeters ?? 100;

  const useHere = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location needed', 'Allow location access to set the work zone where you are standing.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (loc.coords.accuracy != null && loc.coords.accuracy > 50) {
        Alert.alert('Weak location', `Your location is only accurate to ${Math.round(loc.coords.accuracy)} m. Step outside or wait a moment and try again.`);
        return;
      }
      save.mutate({ latitude: loc.coords.latitude, longitude: loc.coords.longitude, radiusMeters: chosen });
    } catch {
      Alert.alert('Location unavailable', 'Your location could not be read. Please try again.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Work zone" subtitle="Where staff can check in from" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <ScrollView contentContainerStyle={s.content}>
        {zone.isLoading ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : (
          <View style={s.card}>
            <Ionicons name={isSet ? 'locate' : 'locate-outline'} size={24} color={isSet ? COLORS.success : COLORS.textSecondary} />
            <Text style={s.cardText}>
              {isSet
                ? `Set: staff must be within ${current!.radiusMeters} m of the saved point.`
                : 'Not set: staff can check in from anywhere.'}
            </Text>
          </View>
        )}

        <Text style={s.label}>How far from this spot can staff check in?</Text>
        <View style={s.row}>
          {RADII.map(r => (
            <TouchableOpacity key={r} style={[s.chip, chosen === r && s.chipOn]} onPress={() => setRadius(r)}>
              <Text style={[s.chipText, chosen === r && s.chipTextOn]}>{r} m</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[s.button, (locating || save.isPending) && s.buttonOff]} disabled={locating || save.isPending} onPress={useHere}>
          {locating || save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Use where I'm standing</Text>}
        </TouchableOpacity>
        <Text style={s.hint}>Stand at the main entrance or centre of the site when you tap this.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 16 },
  card: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  cardText: { flex: 1, color: COLORS.text, fontSize: 14 },
  label: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center' },
  buttonOff: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  hint: { color: COLORS.textSecondary, fontSize: 13 },
});
