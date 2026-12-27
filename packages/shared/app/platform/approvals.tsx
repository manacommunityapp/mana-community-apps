import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  platformControlService,
  statusColor,
  type ChangeRequestItem,
} from '@/services/platformControlService';
import { COLORS } from '@/constants/config';

export default function PlatformApprovalsScreen() {
  const [items, setItems] = useState<ChangeRequestItem[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await platformControlService.listChangeRequests();
      setItems(res.items ?? []);
      setMessage(res.available ? '' : res.message);
    } catch {
      setMessage('Could not load change requests.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const review = (item: ChangeRequestItem, decision: 'APPROVED' | 'REJECTED') => {
    Alert.alert(
      `${decision === 'APPROVED' ? 'Approve' : 'Reject'} #${item.id}`,
      `${item.request_type} · ${item.target_key}\n\n${item.summary}\n\n(Two-person rule enforced server-side.)`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'APPROVED' ? 'Approve' : 'Reject',
          style: decision === 'REJECTED' ? 'destructive' : 'default',
          onPress: () => {
            void (async () => {
              setBusyId(item.id);
              try {
                await platformControlService.reviewChangeRequest(item.id, decision);
                Alert.alert('Recorded', `Request #${item.id} marked ${decision}.`);
                await load(true);
              } catch (err: any) {
                const msg = err?.response?.data?.error || 'Could not submit review (check two-person rule).';
                Alert.alert('Review Blocked', String(msg));
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      >
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Two-person approval enforced: you cannot approve or reject your own change request.</Text>
        </View>
        {message ? <Text style={styles.empty}>{message}</Text> : null}
        {items.length === 0 && !message ? <Text style={styles.empty}>No change requests in queue.</Text> : items.map((cr) => {
          const c = statusColor(cr.status);
          return (
            <View key={cr.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>#{cr.id} · {cr.request_type}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{cr.status}</Text>
                </View>
              </View>
              <Text style={styles.target}>{cr.target_key}</Text>
              <Text style={styles.body}>{cr.summary}</Text>
              <Text style={styles.meta}>Requested by {cr.requested_by}{cr.reviewed_by ? ` · Reviewed by ${cr.reviewed_by}` : ''}</Text>
              {cr.status === 'PENDING' ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.approveBtn}
                    disabled={busyId === cr.id}
                    onPress={() => review(cr, 'APPROVED')}
                  >
                    <Text style={styles.actionText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.rejectBtn}
                    disabled={busyId === cr.id}
                    onPress={() => review(cr, 'REJECTED')}
                  >
                    <Text style={styles.actionText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  infoBox: { backgroundColor: COLORS.primaryLight, borderRadius: 10, padding: 12 },
  infoText: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '600' },
  empty: { fontSize: 13, color: COLORS.textMuted },
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  target: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  body: { fontSize: 13, color: COLORS.textSecondary },
  meta: { fontSize: 11, color: COLORS.textMuted },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  approveBtn: { backgroundColor: COLORS.success, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  rejectBtn: { backgroundColor: COLORS.error, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  actionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
