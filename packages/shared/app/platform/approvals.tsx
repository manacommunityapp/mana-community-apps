import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { platformControlService, type ChangeRequestItem } from '@/services/platformControlService';
import { useAppTheme } from '@/context/ThemeContext';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaBadge, ManaButton, ManaCard, ManaSkeletonCard, ManaStateCard } from '@/components/ui';

function crVariant(status?: string | null): 'success' | 'warning' | 'error' | 'neutral' {
  const s = (status ?? '').toUpperCase();
  if (s === 'APPROVED') return 'success';
  if (s === 'PENDING') return 'warning';
  if (s === 'REJECTED') return 'error';
  return 'neutral';
}

export default function PlatformApprovalsScreen() {
  const { palette, isDark } = useAppTheme();
  const accentText = isDark ? palette.primary : APP_ACCENTS.platform.accent;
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
      <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: palette.appBg }]}>
        <View style={styles.content}>
          <ManaSkeletonCard />
          <ManaSkeletonCard />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: palette.appBg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      >
        <View style={[styles.infoBox, { backgroundColor: palette.primaryLight }]}>
          <Text style={[styles.infoText, { color: palette.onPrimaryContainer }]}>
            Two-person approval enforced: you cannot approve or reject your own change request.
          </Text>
        </View>

        {message ? (
          <ManaStateCard kind="empty" icon="information-circle-outline" title="Queue status" message={message} />
        ) : null}

        {items.length === 0 && !message ? (
          <ManaStateCard
            kind="empty"
            icon="checkmark-done-outline"
            title="No change requests in queue"
            message="Pending production configuration changes appear here."
          />
        ) : (
          items.map((cr) => (
            <ManaCard key={cr.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.title, { color: palette.text }]}>
                  #{cr.id} · {cr.request_type}
                </Text>
                <ManaBadge variant={crVariant(cr.status)} label={cr.status} />
              </View>
              <Text style={[styles.target, { color: accentText }]}>{cr.target_key}</Text>
              <Text style={[styles.body, { color: palette.textSecondary }]}>{cr.summary}</Text>
              <Text style={[styles.meta, { color: palette.textMuted }]}>
                Requested by {cr.requested_by}
                {cr.reviewed_by ? ` · Reviewed by ${cr.reviewed_by}` : ''}
              </Text>
              {cr.status === 'PENDING' ? (
                <View style={styles.actions}>
                  <ManaButton
                    label="Approve"
                    variant="success"
                    disabled={busyId === cr.id}
                    onPress={() => review(cr, 'APPROVED')}
                    style={{ flex: 1 }}
                  />
                  <ManaButton
                    label="Reject"
                    variant="destructive"
                    disabled={busyId === cr.id}
                    onPress={() => review(cr, 'REJECTED')}
                    style={{ flex: 1 }}
                  />
                </View>
              ) : null}
            </ManaCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12 },
  infoBox: { borderRadius: 10, padding: 12 },
  infoText: { fontSize: 12, fontWeight: '600' },
  card: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', flex: 1 },
  target: { fontSize: 12, fontWeight: '600' },
  body: { fontSize: 13 },
  meta: { fontSize: 11 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
