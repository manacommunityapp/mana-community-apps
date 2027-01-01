import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatMs,
  platformControlService,
  type JobExecutionItem,
  type WebhookInboxItem,
} from '@/services/platformControlService';
import { useAppTheme } from '@/context/ThemeContext';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaBadge, ManaButton, ManaCard, ManaSkeletonCard, ManaStateCard } from '@/components/ui';

function jobVariant(status?: string | null): 'success' | 'warning' | 'error' | 'neutral' {
  const s = (status ?? '').toUpperCase();
  if (s === 'SUCCESS' || s === 'COMPLETED') return 'success';
  if (s === 'RUNNING' || s === 'PENDING') return 'warning';
  if (s === 'FAILED') return 'error';
  return 'neutral';
}

export default function PlatformJobsAndWebhooksScreen() {
  const { palette } = useAppTheme();
  const accent = APP_ACCENTS.platform.accent;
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
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Scheduled Jobs ({jobs.length})</Text>
        {jobsNote ? (
          <ManaStateCard kind="empty" icon="information-circle-outline" title="Jobs notice" message={jobsNote} />
        ) : null}
        {jobs.length === 0 && !jobsNote ? (
          <ManaStateCard kind="empty" icon="checkmark-circle-outline" title="No job executions" message="Recent background job runs appear here." />
        ) : (
          jobs.map((job) => {
            const canRetry = Boolean(job.idempotent) && job.status.toUpperCase() === 'FAILED';
            const key = `job-${job.id}`;
            return (
              <ManaCard key={key} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.title, { color: palette.text }]}>{job.job_name}</Text>
                  <ManaBadge variant={jobVariant(job.status)} label={job.status} />
                </View>
                <Text style={[styles.meta, { color: palette.textSecondary }]}>
                  Duration: {formatMs(job.duration_ms)} · Idempotent: {job.idempotent ? 'Yes' : 'No'}
                </Text>
                {job.error_message ? <Text style={[styles.errorText, { color: palette.danger }]}>{job.error_message}</Text> : null}
                {canRetry ? (
                  <ManaButton
                    label={busyKey === key ? 'Retrying…' : 'Retry Job'}
                    accentColor={accent}
                    loading={busyKey === key}
                    disabled={busyKey === key}
                    onPress={() => handleRetryJob(job)}
                  />
                ) : null}
              </ManaCard>
            );
          })
        )}

        <Text style={[styles.sectionTitle, { color: palette.text }]}>Failed Webhooks ({webhooks.length})</Text>
        {webhooks.length === 0 ? (
          <ManaStateCard kind="empty" icon="mail-open-outline" title="No failed webhooks" message="Webhook inbox has zero failed deliveries." />
        ) : (
          webhooks.map((wh) => {
            const key = `wh-${wh.id}`;
            return (
              <ManaCard key={key} style={styles.card}>
                <Text style={[styles.title, { color: palette.text }]}>
                  #{wh.id} · {wh.provider || 'Webhook'} ({wh.eventType || 'event'})
                </Text>
                {wh.lastError ? <Text style={[styles.errorText, { color: palette.danger }]}>{wh.lastError}</Text> : null}
                <ManaButton
                  label={busyKey === key ? 'Replaying…' : 'Replay'}
                  variant="secondary"
                  accentColor={accent}
                  loading={busyKey === key}
                  disabled={busyKey === key}
                  onPress={() => handleReplayWebhook(wh)}
                />
              </ManaCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  card: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', flex: 1 },
  meta: { fontSize: 12 },
  errorText: { fontSize: 12 },
});
