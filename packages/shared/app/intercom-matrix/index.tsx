import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/config';
import { intercomMatrixService } from '@/services/intercomMatrixService';
import type { FamilyResolutionRaceResult, OemWakeupEvaluationResult } from '@/types/intercomMatrix';

export default function IntercomMatrixScreen() {
  const [oemResult, setOemResult] = useState<OemWakeupEvaluationResult | null>(null);
  const [raceResult, setRaceResult] = useState<FamilyResolutionRaceResult | null>(null);

  const handleOemTest = async (whitelisted: boolean) => {
    try {
      const res = await intercomMatrixService.evaluateOemWakeup('XIAOMI_MIUI', 'KILLED_APP', whitelisted);
      setOemResult(res);
      Alert.alert('OEM Matrix', `${res.oemVendor} -> ${res.recommendedFallbackChannel}`);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'OEM check failed');
    }
  };

  const handleRaceTest = async () => {
    try {
      const res = await intercomMatrixService.runFamilyRace();
      setRaceResult(res);
      Alert.alert('Concurrent Race', `Winner: ${res.winningDeviceId} | Still Ringing: ${res.stillRingingDeviceCount}`);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Race failed');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>e-Intercom &amp; OEM Matrix</Text>
        <Text style={styles.subtitle}>Xiaomi/Vivo/Oppo/Samsung Doze + Family Race Verification</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>OEM Killed-App &amp; Battery Saver Check</Text>
          {oemResult && (
            <Text style={styles.metric}>
              {oemResult.oemVendor} ({oemResult.appState}) → {oemResult.recommendedFallbackChannel}
            </Text>
          )}
          <TouchableOpacity style={styles.warnBtn} onPress={() => handleOemTest(false)}>
            <Text style={styles.buttonText}>Test Un-Whitelisted Xiaomi Killed App</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={() => handleOemTest(true)}>
            <Text style={styles.buttonText}>Test Autostart-Whitelisted Xiaomi</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Concurrent Approve vs Deny Family Race</Text>
          {raceResult && (
            <Text style={styles.metric}>
              Winner: {raceResult.winningDeviceId} ({raceResult.winningDecision}) • Still Ringing:{' '}
              {raceResult.stillRingingDeviceCount}
            </Text>
          )}
          <TouchableOpacity style={styles.button} onPress={handleRaceTest}>
            <Text style={styles.buttonText}>Run Millisecond Family Race</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scroll: { padding: 16, gap: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#475569' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  metric: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  button: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  warnBtn: {
    backgroundColor: '#d97706',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
