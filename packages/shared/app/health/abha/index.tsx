import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { COLORS } from '@/constants/config';

/** Linking ABHA needs the government ABDM connection, which is not in place; the app must not show made-up health IDs or records. */
export default function AbhaNotAvailable() {
  const router = useRouter();
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="ABHA Health ID" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <View style={s.body}>
        <Ionicons name="card-outline" size={44} color={COLORS.textSecondary} />
        <Text style={s.title}>Not available yet</Text>
        <Text style={s.text}>Linking your ABHA Health ID is not available in the app yet. You can still use your ABHA through the ABHA app or your hospital.</Text>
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
