import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { dailyHelpService } from '@/services/dailyHelpService';
import type { CrossSocietyStaffProfile, StaffGateScanResult } from '@/types/dailyHelp';

export default function DailyHelpScreen() {
  const { user } = useAuth();
  const communityId = Number(user?.communityId);
  const staffUuid = user?.id != null ? String(user.id) : '';
  const [profile, setProfile] = useState<CrossSocietyStaffProfile | null>(null);
  const [lastScan, setLastScan] = useState<StaffGateScanResult | null>(null);

  const handleLoadProfile = async () => {
    if (!staffUuid) {
      Alert.alert('Profile incomplete', 'Your staff identity could not be determined.');
      return;
    }
    try {
      const p = await dailyHelpService.getCrossSocietyProfile(staffUuid);
      setProfile(p);
    } catch (e) {
      Alert.alert('Lookup Failed', e instanceof Error ? e.message : 'Unable to fetch worker profile');
    }
  };

  const handleGateScan = async (dir: 'IN' | 'OUT') => {
    if (!Number.isFinite(communityId) || communityId <= 0 || !staffUuid) {
      Alert.alert('Profile incomplete', 'Your community or staff identity could not be determined.');
      return;
    }
    try {
      const res =
        dir === 'IN'
          ? await dailyHelpService.recordGateEntry(communityId, staffUuid, 'Main Gate')
          : await dailyHelpService.recordGateExit(communityId, staffUuid, 'Main Gate');
      setLastScan(res);
      Alert.alert(`Gate ${res.gateState}`, res.message);
    } catch (e) {
      Alert.alert('Scan Error', e instanceof Error ? e.message : 'Gate scan failed');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Daily Help &amp; Staff Attendance</Text>
        <Text style={styles.subtitle}>Multi-society worker identity &amp; multi-flat notifications</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cross-Society Worker Profile</Text>
          {profile ? (
            <>
              <Text style={styles.metric}>
                {profile.displayName} ({profile.primaryCategory}) • ⭐ {profile.aggregateRating}
              </Text>
              <Text style={styles.hint}>
                Societies: {profile.affiliatedCommunities.join(', ')}
              </Text>
            </>
          ) : (
            <Text style={styles.hint}>Tap below to load global worker profile</Text>
          )}
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleLoadProfile}>
            <Text style={styles.secondaryBtnText}>Load Multi-Society Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Gate Check-In / Check-Out Fan-Out</Text>
          {lastScan && (
            <Text style={styles.metric}>
              {lastScan.gateState}: {lastScan.message}
            </Text>
          )}
          <TouchableOpacity style={styles.button} onPress={() => handleGateScan('IN')}>
            <Text style={styles.buttonText}>Scan Entry (Notify All Flats)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.warnBtn} onPress={() => handleGateScan('OUT')}>
            <Text style={styles.buttonText}>Scan Exit (Reconcile Dwell)</Text>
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
  hint: { fontSize: 12, color: '#64748b' },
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
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '600' },
});
