import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  platformControlService,
  type PlatformAlertItem,
  type PlatformIncident,
} from '@/services/platformControlService';
import { useAppTheme } from '@/context/ThemeContext';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaBadge, ManaButton, ManaCard, ManaSkeletonCard, ManaStateCard } from '@/components/ui';

function sevVariant(severity?: string | null): 'error' | 'warning' | 'info' | 'neutral' {
  const s = (severity ?? '').toUpperCase();
  if (s === 'CRITICAL' || s === 'SEV1' || s === 'HIGH') return 'error';
  if (s === 'WARNING' || s === 'SEV2' || s === 'MEDIUM') return 'warning';
  if (s === 'INFO' || s === 'LOW') return 'info';
  return 'neutral';
}

export default function PlatformIncidentsScreen() {
  const { palette } = useAppTheme();
  const accent = APP_ACCENTS.platform.accent;
  const [incidents, setIncidents] = useState<PlatformIncident[]>([]);
  const [alerts, setAlerts] = useState<PlatformAlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [ov, sn] = await Promise.allSettled([
        platformControlService.getOverview(),
        platformControlService.getSnapshot(),
      ]);
      setIncidents(ov.status === 'fulfilled' ? ov.value.activeIncidents : []);
      setAlerts(sn.status === 'fulfilled' ? sn.value.openAlerts : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAck = async (inc: PlatformIncident) => {
    setBusyKey(inc.id);
    try {
      await platformControlService.acknowledgeIncident(inc.id);
      Alert.alert('Acknowledged', `Incident "${inc.title}" acknowledged.`);
      await load(true);
    } catch {
      Alert.alert('Error', 'Could not acknowledge incident.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolve = async (alert: PlatformAlertItem) => {
    setBusyKey(`alert-${alert.id}`);
    try {
      await platformControlService.resolveAlert(alert.id);
      Alert.alert('Resolved', `Alert "${alert.title}" resolved.`);
      await load(true);
    } catch {
      Alert.alert('Error', 'Could not resolve alert.');
    } finally {
      setBusyKey(null);
    }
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
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Active Incidents ({incidents.length})</Text>
        {incidents.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="shield-checkmark-outline"
            title="No active live-probe incidents"
            message="All live gateway and service probes report healthy status."
          />
        ) : (
          incidents.map((inc) => (
            <ManaCard key={inc.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.title, { color: palette.text }]}>{inc.title}</Text>
                <ManaBadge variant={sevVariant(inc.severity)} label={inc.severity} />
              </View>
              <Text style={[styles.body, { color: palette.textSecondary }]}>{inc.message}</Text>
              <ManaButton
                label={busyKey === inc.id ? 'Acknowledging…' : inc.acknowledged ? 'Acknowledged' : 'Acknowledge'}
                accentColor={accent}
                loading={busyKey === inc.id}
                disabled={inc.acknowledged || busyKey === inc.id}
                onPress={() => void handleAck(inc)}
              />
            </ManaCard>
          ))
        )}

        <Text style={[styles.sectionTitle, { color: palette.text }]}>Persisted Platform Alerts ({alerts.length})</Text>
        {alerts.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="notifications-off-outline"
            title="No open platform alerts"
            message="Resolved alerts are cleared from the active queue."
          />
        ) : (
          alerts.map((alert) => {
            const key = `alert-${alert.id}`;
            return (
              <ManaCard key={key} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.title, { color: palette.text }]}>{alert.title}</Text>
                  <ManaBadge variant={sevVariant(alert.severity)} label={alert.severity} />
                </View>
                <Text style={[styles.body, { color: palette.textSecondary }]}>{alert.description}</Text>
                <ManaButton
                  label={busyKey === key ? 'Resolving…' : 'Resolve'}
                  variant="secondary"
                  accentColor={accent}
                  loading={busyKey === key}
                  disabled={busyKey === key}
                  onPress={() => void handleResolve(alert)}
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
  card: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', flex: 1 },
  body: { fontSize: 12 },
});
