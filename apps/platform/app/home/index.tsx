import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import {
  formatMs,
  platformControlService,
  type ChangeRequestItem,
  type PlatformIncident,
} from '@/services/platformControlService';
import {
  ManaAppScreen,
  ManaBadge,
  ManaButton,
  ManaCard,
  ManaMetricTile,
  ManaSkeletonCard,
  ManaStateCard,
  ManaTabletSplit,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function ControlAlertsHomeScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.platform.accent;
  const accentText = isDark ? palette.primary : accent;
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const { data: overview, isLoading: loadingOverview, isError: errorOverview, refetch: refetchOverview } = useQuery({
    queryKey: ['control-overview'],
    queryFn: () => platformControlService.getOverview(),
  });

  const { data: snapshot, refetch: refetchSnapshot } = useQuery({
    queryKey: ['control-snapshot'],
    queryFn: () => platformControlService.getSnapshot().catch(() => null),
  });

  const { data: changeEnvelope, isLoading: loadingApprovals, refetch: refetchApprovals } = useQuery({
    queryKey: ['control-change-requests'],
    queryFn: () => platformControlService.listChangeRequests().catch(() => ({ available: false, message: 'Approvals unavailable', items: [] })),
  });

  const incidents = overview?.activeIncidents ?? [];
  const openAlerts = snapshot?.openAlerts ?? [];
  const allChangeRequests = changeEnvelope?.items ?? [];
  const pendingApprovals = allChangeRequests.filter((c) => c.status === 'PENDING');
  const tenants = snapshot?.tenantHealth ?? [];

  const onRefresh = () => {
    void Promise.all([refetchOverview(), refetchSnapshot(), refetchApprovals()]);
  };

  const handleAckIncident = async (inc: PlatformIncident) => {
    setBusyKey(`inc-${inc.id}`);
    try {
      await platformControlService.acknowledgeIncident(inc.id);
      Alert.alert('Acknowledged', `Incident "${inc.title}" acknowledged.`);
      await refetchOverview();
    } catch {
      Alert.alert('Error', 'Could not acknowledge incident.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewChange = (item: ChangeRequestItem, decision: 'APPROVED' | 'REJECTED') => {
    Alert.alert(
      `${decision === 'APPROVED' ? 'Approve' : 'Reject'} #${item.id}`,
      `${item.request_type} · ${item.target_key}\n\n${item.summary}\n\nTwo-person rule enforced server-side.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'APPROVED' ? 'Approve' : 'Reject',
          style: decision === 'REJECTED' ? 'destructive' : 'default',
          onPress: () => {
            void (async () => {
              setBusyKey(`cr-${item.id}`);
              try {
                await platformControlService.reviewChangeRequest(item.id, decision);
                Alert.alert('Recorded', `Request #${item.id} marked ${decision}.`);
                await refetchApprovals();
              } catch (err: any) {
                const msg = err?.response?.data?.error || 'Could not submit review (check two-person rule).';
                Alert.alert('Review Blocked', String(msg));
              } finally {
                setBusyKey(null);
              }
            })();
          },
        },
      ],
    );
  };

  const primaryPane = (
    <View style={s.colGap}>
      <ManaCard variant="accent" accentBorderColor={accent} style={s.card}>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[s.eyebrow, { color: accentText }]}>CLUSTER TELEMETRY</Text>
            <Text style={[s.cardTitle, { color: palette.text }]}>
              {overview?.overallStatus ?? (errorOverview ? 'UNREACHABLE' : 'CHECKING…')}
            </Text>
          </View>
          <ManaBadge
            variant={
              overview?.overallStatus === 'UP'
                ? 'success'
                : overview?.overallStatus === 'DEGRADED'
                  ? 'warning'
                  : 'error'
            }
            label={overview?.overallStatus ?? 'UNKNOWN'}
          />
        </View>
        <Text style={[s.meta, { color: palette.textSecondary }]}>
          P95: {formatMs(overview?.clusterMetrics.p95LatencyMs ?? snapshot?.apiHealth.p95LatencyMs)} · Error rate:{' '}
          {overview ? `${overview.clusterMetrics.overallErrorRate.toFixed(2)}%` : 'Unavailable'} · Outbox:{' '}
          {snapshot ? `${snapshot.jobStats.pendingOutbox} pending` : 'Unavailable'}
        </Text>
        <View style={s.btnRow}>
          <ManaButton
            label="Platform Health"
            variant="secondary"
            accentColor={accent}
            onPress={() => router.push('/platform')}
            style={{ flex: 1 }}
          />
          <ManaButton
            label="Jobs & Webhooks"
            variant="secondary"
            onPress={() => router.push('/platform/jobs')}
            style={{ flex: 1 }}
          />
        </View>
      </ManaCard>

      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          Active Incidents ({incidents.length + openAlerts.length})
        </Text>
        <TouchableOpacity onPress={() => router.push('/platform/incidents')}>
          <Text style={[s.link, { color: accentText }]}>Inspect queue</Text>
        </TouchableOpacity>
      </View>

      {loadingOverview ? (
        <ManaSkeletonCard />
      ) : errorOverview ? (
        <ManaStateCard
          kind="error"
          title="Telemetry unreachable"
          message="Could not reach platform health endpoints."
          actionLabel="Retry"
          onAction={onRefresh}
        />
      ) : incidents.length === 0 ? (
        <ManaStateCard
          kind="empty"
          icon="shield-checkmark-outline"
          title="No active SEV-1/2 incidents"
          message="Live service probes report healthy status across core gateways."
        />
      ) : (
        incidents.slice(0, 4).map((inc) => (
          <ManaCard key={inc.id} style={s.card}>
            <View style={s.rowBetween}>
              <Text style={[s.rowTitle, { color: palette.text }]}>{inc.title}</Text>
              <ManaBadge
                variant={inc.severity === 'CRITICAL' ? 'error' : inc.severity === 'WARNING' ? 'warning' : 'info'}
                label={inc.severity}
              />
            </View>
            <Text style={[s.meta, { color: palette.textSecondary }]}>
              {inc.sourceService} · {inc.message}
            </Text>
            <View style={s.btnRow}>
              <ManaButton
                label={busyKey === `inc-${inc.id}` ? 'Acknowledging…' : inc.acknowledged ? 'Acknowledged' : 'Acknowledge'}
                variant="secondary"
                accentColor={accent}
                disabled={inc.acknowledged || busyKey === `inc-${inc.id}`}
                onPress={() => void handleAckIncident(inc)}
              />
              <ManaButton
                label="Inspect Logs"
                variant="tertiary"
                onPress={() => router.push('/platform/incidents')}
              />
            </View>
          </ManaCard>
        ))
      )}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          Two-Person Approvals ({pendingApprovals.length})
        </Text>
        <TouchableOpacity onPress={() => router.push('/platform/approvals')}>
          <Text style={[s.link, { color: accentText }]}>Full queue</Text>
        </TouchableOpacity>
      </View>

      {loadingApprovals ? (
        <ManaSkeletonCard />
      ) : pendingApprovals.length === 0 ? (
        <ManaStateCard
          kind="empty"
          icon="checkmark-done-circle-outline"
          title="No pending change approvals"
          message={changeEnvelope?.available === false ? changeEnvelope.message : 'Production governance queue is clear.'}
        />
      ) : (
        pendingApprovals.slice(0, 4).map((cr) => (
          <ManaCard key={cr.id} style={s.card}>
            <View style={s.rowBetween}>
              <Text style={[s.rowTitle, { color: palette.text }]}>
                #{cr.id} · {cr.request_type}
              </Text>
              <ManaBadge variant="warning" label={cr.status} />
            </View>
            <Text style={[s.targetKey, { color: accentText }]}>{cr.target_key}</Text>
            <Text style={[s.meta, { color: palette.textSecondary }]}>{cr.summary}</Text>
            <Text style={[s.auditText, { color: palette.textMuted }]}>Requested by {cr.requested_by}</Text>
            <View style={s.btnRow}>
              <ManaButton
                label="Approve"
                variant="success"
                disabled={busyKey === `cr-${cr.id}`}
                onPress={() => handleReviewChange(cr, 'APPROVED')}
                style={{ flex: 1 }}
              />
              <ManaButton
                label="Reject"
                variant="destructive"
                disabled={busyKey === `cr-${cr.id}`}
                onPress={() => handleReviewChange(cr, 'REJECTED')}
                style={{ flex: 1 }}
              />
            </View>
          </ManaCard>
        ))
      )}
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={currentApp.name}
        subtitle="SUPER_ADMIN On-Call"
        icon="shield-checkmark"
        accentColor={accent}
        statusBadge={{ label: 'Verified', variant: 'success', icon: 'shield-checkmark' }}
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
      >
        <View style={s.kpiRow}>
          <ManaMetricTile
            label="Incidents"
            value={String(incidents.length + openAlerts.length)}
            tone={incidents.length + openAlerts.length > 0 ? 'danger' : 'success'}
            onPress={() => router.push('/platform/incidents')}
          />
          <ManaMetricTile
            label="Approvals"
            value={String(pendingApprovals.length)}
            tone={pendingApprovals.length > 0 ? 'warning' : 'default'}
            onPress={() => router.push('/platform/approvals')}
          />
          <ManaMetricTile
            label="Tenants"
            value={String(tenants.length)}
            tone="primary"
            onPress={() => router.push('/platform/tenants')}
          />
        </View>

        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 14, paddingBottom: 32 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  colGap: { gap: 12 },
  card: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { fontSize: 13, fontWeight: '600' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.headlineLg, marginTop: 2 },
  rowTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  targetKey: { fontSize: 12, fontWeight: '700' },
  meta: { fontSize: 12 },
  auditText: { fontSize: 11 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
