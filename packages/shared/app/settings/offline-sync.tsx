import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { offlineSyncService } from '@/services/offlineSyncService';
import { backgroundSync } from '@/services/backgroundSync';
import { requestQueue, type QueuedRequest } from '@/services/requestQueue';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { ManaBadge, ManaButton, ManaCard, ManaStateCard } from '@/components/ui';

export default function OfflineSyncScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const [queue, setQueue] = useState<QueuedRequest[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncFailed, setLastSyncFailed] = useState(false);

  const refreshQueue = async () => {
    const all = await requestQueue.getAll();
    setQueue(all.filter((item) => item.identity.userId === Number(user?.id) && item.identity.communityId === (user?.communityId ?? null)));
  };

  useEffect(() => {
    void refreshQueue();
    const unsubscribeStatus = offlineSyncService.onStatusChange(setIsOnline);
    const unsubscribeQueue = requestQueue.subscribe(() => { void refreshQueue(); });
    return () => { unsubscribeStatus(); unsubscribeQueue(); };
  }, [user?.id, user?.communityId]);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const result = await backgroundSync.run();
      await refreshQueue();
      setLastSyncFailed(result.failed > 0 || result.conflicts.length > 0);
      Alert.alert('Sync Finished', `${result.succeeded} confirmed, ${result.failed} failed, ${result.conflicts.length} conflict(s).`);
    } catch (err) {
      setLastSyncFailed(true);
      await refreshQueue();
      const stillPending = queue.filter((item) => item.status === 'PENDING').length;
      Alert.alert(
        'Sync Failed',
        `Sync could not complete. Nothing was confirmed by the server. ${stillPending} item(s) remain pending.`
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.appBg }]}>
      <Header
        title="Offline & Sync"
        subtitle={`${queue.length} item(s) queued`}
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Status Card */}
        <ManaCard style={styles.statusCard}>
          <View style={styles.statusHeaderRow}>
            <ManaBadge
              variant={isOnline ? 'success' : 'warning'}
              icon={isOnline ? 'cloud-done-outline' : 'cloud-offline-outline'}
              label={isOnline ? 'Online (Connected)' : 'Offline Mode'}
            />
          </View>
          <Text style={[styles.statusDescription, { color: palette.textSecondary }]}>
            Only bill-paid records are queued for retry. Queued changes stay on this device until the server confirms them; a queued change is not a completed payment.
          </Text>

          {lastSyncFailed && (
            <View style={[styles.failureBanner, { backgroundColor: palette.dangerLight, borderColor: palette.danger }]}>
              <Ionicons name="alert-circle-outline" size={16} color={palette.onErrorContainer} />
              <Text style={[styles.failureBannerText, { color: palette.onErrorContainer }]}>
                Some queued changes could not be confirmed. Review the status of each item below before treating it as complete.
              </Text>
            </View>
          )}

          <ManaButton
            label="Sync Pending Items Now"
            icon="cloud-upload-outline"
            onPress={handleSyncNow}
            loading={syncing}
            fullWidth
          />
        </ManaCard>

        {/* Persisted Queue List */}
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionHeader, { color: palette.text }]}>On-device queue ({queue.length})</Text>
        </View>

        {queue.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="checkmark-done-circle-outline"
            title="All caught up"
            message="No queued changes waiting on this device."
          />
        ) : (
          queue.map((item) => (
            <ManaCard key={item.id} style={styles.mutationCard}>
              <View style={styles.mutationHeader}>
                <View style={[styles.mutationTypeBadge, { backgroundColor: palette.surfaceSubtle }]}>
                  <Text style={[styles.mutationTypeText, { color: palette.text }]}>{item.operation.type.replaceAll('_', ' ')}</Text>
                </View>
                <ManaBadge
                  variant={item.status === 'PENDING' ? 'warning' : item.status === 'CONFLICT' || item.status === 'FAILED' ? 'error' : 'neutral'}
                  label={item.status}
                />
              </View>

              <Text style={[styles.mutationId, { color: palette.text }]}>
                #{item.seqId} · {item.operation.type === 'MARK_BILL_PAID' ? `Bill ${item.operation.billId}` : item.operation.type === 'VISITOR_DENY' ? `${item.operation.passCode} (denied)` : item.operation.type === 'VISITOR_PHOTO' ? `${item.operation.passCode} (photo)` : `${item.operation.passCode} (${item.operation.gate})`}
              </Text>
              <Text style={[styles.mutationPayload, { color: palette.textMuted }]} numberOfLines={2}>
                {item.lastError ?? `${item.retryCount} retry attempt(s)`}
              </Text>
              <Text style={[styles.mutationTimestamp, { color: palette.textMuted }]}>
                Added: {new Date(item.createdAt).toLocaleString()}
              </Text>
              <View style={styles.itemActions}>
                {item.status === 'FAILED' && (
                  <TouchableOpacity onPress={async () => { await requestQueue.retry(item.id); if (isOnline) await backgroundSync.run(); }}>
                    <Text style={[styles.clearBtnText, { color: palette.link }]}>Retry</Text>
                  </TouchableOpacity>
                )}
                {item.status !== 'PENDING' && (
                  <TouchableOpacity onPress={() => requestQueue.remove(item.id)}>
                    <Text style={[styles.clearBtnText, { color: palette.danger }]}>Discard item</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { padding: 14, gap: 12 },
  statusCard: { gap: 12 },
  statusHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  statusDescription: { ...DESIGN_TYPOGRAPHY.bodySm },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionHeader: { ...DESIGN_TYPOGRAPHY.titleLg },
  clearBtnText: { ...DESIGN_TYPOGRAPHY.labelMd },
  failureBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  failureBannerText: { flex: 1, ...DESIGN_TYPOGRAPHY.bodySm },
  mutationCard: { gap: 6 },
  mutationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mutationTypeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.xs },
  mutationTypeText: { ...DESIGN_TYPOGRAPHY.labelSm },
  mutationId: { ...DESIGN_TYPOGRAPHY.titleMd, fontVariant: ['tabular-nums'] },
  mutationPayload: { ...DESIGN_TYPOGRAPHY.bodySm },
  mutationTimestamp: { ...DESIGN_TYPOGRAPHY.labelSm, fontVariant: ['tabular-nums'] },
  itemActions: { flexDirection: 'row', gap: 16, marginTop: 4 },
});
