import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  platformControlService,
  statusColor,
  type PlatformAlertItem,
  type PlatformIncident,
} from '@/services/platformControlService';
import { COLORS } from '@/constants/config';

export default function PlatformIncidentsScreen() {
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
        <Text style={styles.sectionTitle}>Active Incidents ({incidents.length})</Text>
        {incidents.length === 0 ? <Text style={styles.empty}>No active live-probe incidents.</Text> : incidents.map((inc) => {
          const c = statusColor(inc.severity);
          return (
            <View key={inc.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{inc.title}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{inc.severity}</Text>
                </View>
              </View>
              <Text style={styles.body}>{inc.message}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.actionBtn}
                disabled={busyKey === inc.id}
                onPress={() => void handleAck(inc)}
              >
                <Text style={styles.actionText}>{busyKey === inc.id ? 'Acknowledging…' : 'Acknowledge'}</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <Text style={styles.sectionTitle}>Persisted Platform Alerts ({alerts.length})</Text>
        {alerts.length === 0 ? <Text style={styles.empty}>No open platform alerts.</Text> : alerts.map((alert) => {
          const c = statusColor(alert.severity);
          const key = `alert-${alert.id}`;
          return (
            <View key={key} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{alert.title}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{alert.severity}</Text>
                </View>
              </View>
              <Text style={styles.body}>{alert.description}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.actionBtn}
                disabled={busyKey === key}
                onPress={() => void handleResolve(alert)}
              >
                <Text style={styles.actionText}>{busyKey === key ? 'Resolving…' : 'Resolve'}</Text>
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
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.text, flex: 1 },
  body: { fontSize: 12, color: COLORS.textSecondary },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  actionBtn: { alignSelf: 'flex-start', backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  actionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
