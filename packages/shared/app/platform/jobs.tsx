import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatMs,
  platformControlService,
  statusColor,
  type JobExecutionItem,
  type WebhookInboxItem,
} from '@/services/platformControlService';
import { COLORS } from '@/constants/config';

export default function PlatformJobsAndWebhooksScreen() {
  const [jobs, setJobs] = useState<JobExecutionItem[]>([]);
  const [jobsNote, setJobsNote] = useState('');
  const [webhooks, setWebhooks] = useState<WebhookInboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [j, w] = await Promise.allSettled([
        platformControlService.listJobs(),
        platformControlService.listFailedWebhooks(),
      ]);
      if (j.status === 'fulfilled') {
        setJobs(j.value.items ?? []);
        setJobsNote(j.value.available ? '' : j.value.message);
      } else {
        setJobsNote('Could not load job execution history.');
      }
      setWebhooks(w.status === 'fulfilled' ? w.value : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRetryJob = (job: JobExecutionItem) => {
    Alert.alert('Retry Idempotent Job', `Retry "${job.job_name}" (#${job.id})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Retry',
        onPress: () => {
          void (async () => {
            const key = `job-${job.id}`;
            setBusyKey(key);
            try {
              const res = await platformControlService.retryJob(job.id);
              Alert.alert('Retry Finished', res.succeeded ? 'Job succeeded.' : 'Job failed again.');
              await load(true);
            } catch (err: any) {
              Alert.alert('Retry Blocked', String(err?.response?.data?.error || 'Could not retry job.'));
            } finally {
              setBusyKey(null);
            }
          })();
        },
      },
    ]);
  };

  const handleReplayWebhook = (wh: WebhookInboxItem) => {
    Alert.alert('Replay Webhook', `Replay failed webhook #${wh.id} (${wh.provider || 'provider'})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replay',
        onPress: () => {
          void (async () => {
            const key = `wh-${wh.id}`;
            setBusyKey(key);
            try {
              const res = await platformControlService.replayWebhook(wh.id);
              Alert.alert('Replay Result', res.replayed ? 'Webhook replayed.' : 'Webhook could not be replayed.');
              await load(true);
            } catch {
              Alert.alert('Error', 'Replay request failed.');
            } finally {
              setBusyKey(null);
            }
          })();
        },
      },
    ]);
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
        <Text style={styles.sectionTitle}>Scheduled Jobs ({jobs.length})</Text>
        {jobsNote ? <Text style={styles.empty}>{jobsNote}</Text> : null}
        {jobs.length === 0 && !jobsNote ? <Text style={styles.empty}>No job executions recorded.</Text> : jobs.map((job) => {
          const c = statusColor(job.status);
          const canRetry = Boolean(job.idempotent) && job.status.toUpperCase() === 'FAILED';
          const key = `job-${job.id}`;
          return (
            <View key={key} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{job.job_name}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{job.status}</Text>
                </View>
              </View>
              <Text style={styles.meta}>Duration: {formatMs(job.duration_ms)} · Idempotent: {job.idempotent ? 'Yes' : 'No'}</Text>
              {job.error_message ? <Text style={styles.errorText}>{job.error_message}</Text> : null}
              {canRetry ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.actionBtn}
                  disabled={busyKey === key}
                  onPress={() => handleRetryJob(job)}
                >
                  <Text style={styles.actionText}>{busyKey === key ? 'Retrying…' : 'Retry Job'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.sectionTitle}>Failed Webhooks ({webhooks.length})</Text>
        {webhooks.length === 0 ? <Text style={styles.empty}>No failed webhooks in inbox.</Text> : webhooks.map((wh) => {
          const key = `wh-${wh.id}`;
          return (
            <View key={key} style={styles.card}>
              <Text style={styles.title}>#{wh.id} · {wh.provider || 'Webhook'} ({wh.eventType || 'event'})</Text>
              {wh.lastError ? <Text style={styles.errorText}>{wh.lastError}</Text> : null}
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.actionBtn}
                disabled={busyKey === key}
                onPress={() => handleReplayWebhook(wh)}
              >
                <Text style={styles.actionText}>{busyKey === key ? 'Replaying…' : 'Replay'}</Text>
              </TouchableOpacity>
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
  sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  empty: { fontSize: 13, color: COLORS.textMuted },
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.text, flex: 1 },
  meta: { fontSize: 12, color: COLORS.textSecondary },
  errorText: { fontSize: 12, color: COLORS.error },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  actionBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  actionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
