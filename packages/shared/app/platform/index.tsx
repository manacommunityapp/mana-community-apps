import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatMs,
  platformControlService,
  type PlatformOpsOverview,
  type PlatformSnapshot,
} from '@/services/platformControlService';
import { useAppTheme } from '@/context/ThemeContext';
import {
  ManaBadge,
  ManaCard,
  ManaMetricTile,
  ManaSkeletonCard,
  ManaStateCard,
} from '@/components/ui';

function statusBadgeVariant(status?: string | null): 'success' | 'warning' | 'error' | 'neutral' {
  const s = (status ?? 'UNKNOWN').toUpperCase();
  if (s === 'UP' || s === 'HEALTHY' || s === 'ACTIVE') return 'success';
  if (s === 'DEGRADED' || s === 'WARNING') return 'warning';
  if (s === 'DOWN' || s === 'CRITICAL' || s === 'FAILED') return 'error';
  return 'neutral';
}

export default function PlatformHealthScreen() {
  const { palette } = useAppTheme();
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
        {error ? (
          <ManaStateCard
            kind="error"
            title="Cluster telemetry unavailable"
            message={error}
            actionLabel="Retry"
            onAction={() => void load(true)}
          />
        ) : null}

        <ManaCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Overall Status</Text>
            <ManaBadge
              variant={statusBadgeVariant(overview?.overallStatus)}
              label={overview?.overallStatus ?? 'UNAVAILABLE'}
            />
          </View>
          <View style={styles.grid}>
            <ManaMetricTile
              label="P95 Latency"
              value={formatMs(overview?.clusterMetrics.p95LatencyMs ?? snapshot?.apiHealth.p95LatencyMs)}
            />
            <ManaMetricTile
              label="5xx Error Rate"
              value={overview ? `${overview.clusterMetrics.overallErrorRate.toFixed(2)}%` : 'Unavailable'}
              tone={overview && overview.clusterMetrics.overallErrorRate > 1 ? 'danger' : 'default'}
            />
          </View>
          <View style={styles.grid}>
            <ManaMetricTile
              label="DB Pool"
              value={
                snapshot && snapshot.dbPool.maxPoolSize > 0
                  ? `${snapshot.dbPool.activeConnections}/${snapshot.dbPool.maxPoolSize}`
                  : 'Unavailable'
              }
            />
            <ManaMetricTile
              label="Outbox Backlog"
              value={snapshot ? `${snapshot.jobStats.pendingOutbox} pending` : 'Unavailable'}
            />
          </View>
        </ManaCard>

        {overview?.telemetryNotes?.length ? (
          <View style={[styles.noteBox, { backgroundColor: palette.warningLight }]}>
            <Text style={[styles.noteTitle, { color: palette.onWarningContainer }]}>Unavailable Telemetry</Text>
            <Text style={[styles.noteBody, { color: palette.onWarningContainer }]}>
              {overview.telemetryNotes.slice(0, 3).join(' ')}
            </Text>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { color: palette.text }]}>Services ({overview?.services.length ?? 0})</Text>
        {(overview?.services ?? []).map((svc) => (
          <ManaCard key={svc.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.itemTitle, { color: palette.text }]}>{svc.name}</Text>
              <ManaBadge variant={statusBadgeVariant(svc.status)} label={svc.status} />
            </View>
            <Text style={[styles.meta, { color: palette.textSecondary }]}>
              :{svc.port} · {formatMs(svc.latencyMs)} · {svc.details}
            </Text>
          </ManaCard>
        ))}

        <Text style={[styles.footer, { color: palette.textMuted }]}>
          DB ER Explorer, log exports, chaos experiments, and feature-flag editing stay on the desktop web portal.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12 },
  card: { padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  itemTitle: { fontSize: 14, fontWeight: '600', flex: 1 },
  meta: { fontSize: 12 },
  grid: { flexDirection: 'row', gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  noteBox: { borderRadius: 10, padding: 12, gap: 4 },
  noteTitle: { fontSize: 12, fontWeight: '700' },
  noteBody: { fontSize: 12 },
  footer: { fontSize: 11, textAlign: 'center', marginTop: 8 },
});
