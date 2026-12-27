import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatMs,
  platformControlService,
  statusColor,
  type PlatformOpsOverview,
  type PlatformSnapshot,
} from '@/services/platformControlService';
import { COLORS } from '@/constants/config';

export default function PlatformHealthScreen() {
  const [overview, setOverview] = useState<PlatformOpsOverview | null>(null);
  const [snapshot, setSnapshot] = useState<PlatformSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [ov, sn] = await Promise.allSettled([
        platformControlService.getOverview(),
        platformControlService.getSnapshot(),
      ]);
      setOverview(ov.status === 'fulfilled' ? ov.value : null);
      setSnapshot(sn.status === 'fulfilled' ? sn.value : null);
      if (ov.status === 'rejected' && sn.status === 'rejected') {
        setError('Could not reach platform health endpoints.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const badge = statusColor(overview?.overallStatus ?? 'UNKNOWN');

  return (
    <SafeAreaView edges={['bottom']} style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      >
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Overall Status</Text>
            <View style={[styles.badge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.badgeText, { color: badge.fg }]}>{overview?.overallStatus ?? 'UNAVAILABLE'}</Text>
            </View>
          </View>
          <View style={styles.grid}>
            <Metric label="P95 Latency" value={formatMs(overview?.clusterMetrics.p95LatencyMs ?? snapshot?.apiHealth.p95LatencyMs)} />
            <Metric label="5xx Error Rate" value={overview ? `${overview.clusterMetrics.overallErrorRate.toFixed(2)}%` : 'Unavailable'} />
            <Metric label="DB Pool" value={snapshot && snapshot.dbPool.maxPoolSize > 0 ? `${snapshot.dbPool.activeConnections}/${snapshot.dbPool.maxPoolSize}` : 'Unavailable'} />
            <Metric label="Outbox Backlog" value={snapshot ? `${snapshot.jobStats.pendingOutbox} pending` : 'Unavailable'} />
          </View>
        </View>

        {overview?.telemetryNotes?.length ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteTitle}>Unavailable Telemetry</Text>
            <Text style={styles.noteBody}>{overview.telemetryNotes.slice(0, 3).join(' ')}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Services ({overview?.services.length ?? 0})</Text>
        {(overview?.services ?? []).map((svc) => {
          const c = statusColor(svc.status);
          return (
            <View key={svc.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle}>{svc.name}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{svc.status}</Text>
                </View>
              </View>
              <Text style={styles.meta}>:{svc.port} · {formatMs(svc.latencyMs)} · {svc.details}</Text>
            </View>
          );
        })}

        <Text style={styles.footer}>
          DB ER Explorer, log exports, chaos experiments, and feature-flag editing stay on the desktop web portal.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  itemTitle: { fontSize: 14, fontWeight: '600', color: COLORS.text, flex: 1 },
  meta: { fontSize: 12, color: COLORS.textSecondary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { width: '47%', backgroundColor: COLORS.backgroundAlt, borderRadius: 8, padding: 10 },
  metricLabel: { fontSize: 11, color: COLORS.textMuted },
  metricValue: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  noteBox: { backgroundColor: COLORS.warningLight, borderRadius: 10, padding: 12, gap: 4 },
  noteTitle: { fontSize: 12, fontWeight: '700', color: COLORS.warningDark },
  noteBody: { fontSize: 12, color: COLORS.warningDark },
  errorText: { color: COLORS.error, fontSize: 13, fontWeight: '600' },
  footer: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 8 },
});
