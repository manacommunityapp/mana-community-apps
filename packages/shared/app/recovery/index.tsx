import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { formatRupees, recoveryService } from '@/services/recoveryService';
import type { GateEvaluation, GstBackfillJob } from '@/types/recovery';

export default function RecoveryScreen() {
  const { user } = useAuth();
  const societyId = Number(user?.communityId);
  const hasSociety = Number.isFinite(societyId) && societyId > 0;
  const [jobs, setJobs] = useState<GstBackfillJob[]>([]);
  const [gateEval, setGateEval] = useState<GateEvaluation | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const list = await recoveryService.listBackfillJobs();
      setJobs(list);
    } catch {
      // Offline preview safe
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunHealthyChunk = async () => {
    try {
      const target = jobs[0] ?? (await recoveryService.seedGstDemo());
      const updated = await recoveryService.executeAdaptiveChunk(target.jobId, 20);
      Alert.alert(
        'Adaptive Backfill Updated',
        `${updated.status}: ${updated.processedItems}/${updated.affectedFlats} flats (batch=${updated.currentBatchSize})`,
      );
      await loadAll();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Backfill chunk failed');
    }
  };

  const handleEmergencyMitigate = async () => {
    if (!hasSociety) {
      Alert.alert('Error', 'Your community could not be determined.');
      return;
    }
    try {
      await recoveryService.toggleEmergencyOverride(societyId, true);
      const ev = await recoveryService.evaluateGateEntry(societyId, 'RFID-1-0001');
      setGateEval(ev);
      Alert.alert('Gate Override Enabled', `${ev.decision}: ${ev.message}`);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to enable override');
    }
  };

  const handleSurgicalRestore = async () => {
    if (!hasSociety) {
      Alert.alert('Error', 'Your community could not be determined.');
      return;
    }
    try {
      const res = await recoveryService.executePitrRestore(societyId);
      Alert.alert(
        'Surgical PITR Complete',
        `Restored ${res.restoredCount} RFID tags (skipped ${res.skippedBlacklistedOrUntouched})`,
      );
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Restore failed');
    }
  };

  const activeJob = jobs[0];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Operational Recovery &amp; Backfills</Text>
        <Text style={styles.subtitle}>
          AIMD GST Backfill Throttle + 8:15 AM RFID Emergency Mitigation
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>GST Debit-Note Backfill (AIMD)</Text>
          {activeJob ? (
            <>
              <Text style={styles.metric}>
                {activeJob.status} • {activeJob.processedItems}/{activeJob.affectedFlats} flats
              </Text>
              <Text style={styles.hint}>
                Delta: {formatRupees(activeJob.totalDeltaPaise)} • Batch: {activeJob.currentBatchSize} • Lag: {activeJob.lastReplicaLagMs}ms
              </Text>
            </>
          ) : (
            <Text style={styles.hint}>No active GST backfill jobs staged yet</Text>
          )}
          <TouchableOpacity style={styles.button} onPress={handleRunHealthyChunk}>
            <Text style={styles.buttonText}>Run Adaptive GST Chunk (Lag 20ms)</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>8:15 AM RFID Gate Emergency &amp; PITR</Text>
          {gateEval && (
            <Text style={styles.metric}>
              {gateEval.tagId}: {gateEval.decision}
            </Text>
          )}
          <TouchableOpacity style={styles.warnBtn} onPress={handleEmergencyMitigate}>
            <Text style={styles.buttonText}>Enable Emergency Gate Override</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleSurgicalRestore}>
            <Text style={styles.secondaryBtnText}>Execute Surgical PITR Restore</Text>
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
  subtitle: { fontSize: 13, color: '#475569', marginBottom: 4 },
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
