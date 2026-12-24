import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { COLORS } from '@/constants/config';

/** Mana Gold needs a real plan and payment behind it; until then the app does not sell it. */
export default function GoldNotAvailable() {
  const router = useRouter();
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Mana Gold" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <View style={s.body}>
        <Ionicons name="star-outline" size={44} color={COLORS.textSecondary} />
        <Text style={s.title}>Not available yet</Text>
        <Text style={s.text}>Mana Gold membership is not on sale yet. Nothing has been charged and no membership is active.</Text>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  title: { fontSize: 18, fontWeight: '600', color: COLORS.text },
  text: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
});
