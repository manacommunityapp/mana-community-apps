import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Alert, RefreshControl, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import {
  hrSupervisorService, anomalyLabel, sortAlerts, type AlertDecision, type TimeGuardAnomaly,
} from '@/services/hrSupervisorService';
import { contractorStyles as styles } from '@/components/hrm/contractorStyles';
import { COLORS } from '@/constants/config';

function errorText(err: any, fallback: string): string {
  return err?.response?.data?.message || err?.message || fallback;
}

const DECISIONS: { status: AlertDecision; label: string }[] = [
  { status: 'INVESTIGATING', label: 'Looking into it' },
  { status: 'APPROVED_EXCEPTION', label: 'Allowed (genuine reason)' },
  { status: 'DISMISSED', label: 'False alarm' },
];

const STATUS_TEXT: Record<string, string> = {
  FLAGGED: 'New', INVESTIGATING: 'Looking into it', APPROVED_EXCEPTION: 'Allowed', DISMISSED: 'False alarm',
};

/** TimeGuard: attendance alerts (impossible travel, punches far outside the shift, failed face checks, agency over limit). */
export default function TimeGuardScreen() {
  const qc = useQueryClient();
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, [initialize]);
  const [openOnly, setOpenOnly] = useState(true);
  const [chosen, setChosen] = useState<TimeGuardAnomaly | null>(null);
  const [note, setNote] = useState('');

  const alerts = useQuery({
    queryKey: ['hr-timeguard', orgId],
    queryFn: () => hrSupervisorService.anomalies(orgId!),
    enabled: !!orgId,
  });
  const stats = useQuery({
    queryKey: ['hr-timeguard-stats', orgId],
    queryFn: () => hrSupervisorService.stats(orgId!),
    enabled: !!orgId,
  });

  const decide = useMutation({
    mutationFn: (status: AlertDecision) => hrSupervisorService.resolve(orgId!, chosen!.id, status, note.trim()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-timeguard', orgId] });
      qc.invalidateQueries({ queryKey: ['hr-timeguard-stats', orgId] });
      setChosen(null);
      setNote('');
    },
    onError: (err) => Alert.alert('Not saved', errorText(err, 'Try again.')),
  });

  const list = sortAlerts(alerts.data ?? []).filter((a) => !openOnly || a.status === 'FLAGGED' || a.status === 'INVESTIGATING');

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Attendance alerts" showBack />

      {stats.data && (
        <View style={[styles.statsRow, { paddingHorizontal: 16, paddingTop: 8 }]}>
          <View style={[styles.pill, stats.data.criticalOpenCount > 0 ? styles.pillDanger : styles.pillOk]}>
            <Text style={[styles.pillText, stats.data.criticalOpenCount > 0 ? styles.pillDangerText : styles.pillOkText]}>
              {stats.data.criticalOpenCount} critical open
            </Text>
          </View>
          <Text style={styles.meta}>{stats.data.totalAnomalies} in all</Text>
          <Text style={styles.meta}>{stats.data.geoJumps} travel · {stats.data.offShiftAttempts} off-shift · {stats.data.livenessFailures} face</Text>
        </View>
      )}

      <View style={styles.tabs}>
        {[true, false].map((v) => (
          <TouchableOpacity key={String(v)} style={[styles.tab, openOnly === v && styles.tabActive]} onPress={() => setOpenOnly(v)}
            accessibilityRole="tab" accessibilityState={{ selected: openOnly === v }}>
            <Text style={[styles.tabText, openOnly === v && styles.tabTextActive]}>{v ? 'Open' : 'All'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!orgId || alerts.isLoading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      ) : alerts.isError ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Can't load alerts</Text>
          <Text style={styles.emptyDesc}>{errorText(alerts.error, 'Try again.')}</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(a) => a.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={alerts.isRefetching} onRefresh={() => { void alerts.refetch(); void stats.refetch(); }} tintColor={COLORS.primary} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="shield-checkmark-outline" size={44} color={COLORS.success} />
              <Text style={styles.emptyTitle}>{openOnly ? 'No open alerts' : 'No alerts yet'}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.card, { borderLeftWidth: 4, borderLeftColor: item.severity === 'CRITICAL' ? COLORS.error : COLORS.warning }]}
              onPress={() => { setChosen(item); setNote(item.actionTaken ?? ''); }} accessibilityRole="button">
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { flex: 1 }]}>{anomalyLabel(item.anomalyType)}</Text>
                <Text style={styles.meta}>{STATUS_TEXT[item.status] ?? item.status}</Text>
              </View>
              <Text style={styles.cardSub}>
                {[item.personName, item.agencyName, item.gateLocation].filter(Boolean).join(' · ')}
                {' · '}{new Date(item.eventTimestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
              </Text>
              {item.forensicDetails ? <Text style={styles.meta} numberOfLines={3}>{item.forensicDetails}</Text> : null}
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={!!chosen} animationType="slide" transparent onRequestClose={() => setChosen(null)}>
        <View style={styles.modalWrap}>
          {chosen && (
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>{anomalyLabel(chosen.anomalyType)}</Text>
              <Text style={styles.cardSub}>{chosen.personName}</Text>
              {chosen.forensicDetails ? <Text style={[styles.meta, { marginVertical: 8 }]}>{chosen.forensicDetails}</Text> : null}
              <View style={styles.field}>
                <Text style={styles.label}>Note (what you found)</Text>
                <TextInput style={[styles.input, { minHeight: 64 }]} multiline value={note} onChangeText={setNote} accessibilityLabel="Note" />
              </View>
              <View style={{ gap: 8 }}>
                {DECISIONS.map((d) => (
                  <TouchableOpacity key={d.status} style={[styles.secondaryBtn, { alignItems: 'center' }]} disabled={decide.isPending}
                    onPress={() => {
                      if (d.status !== 'INVESTIGATING' && !note.trim()) {
                        Alert.alert('Add a note', 'Say why, so the decision can be checked later.');
                        return;
                      }
                      decide.mutate(d.status);
                    }}>
                    <Text style={styles.secondaryBtnText}>{d.label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={{ alignItems: 'center', padding: 10 }} onPress={() => setChosen(null)}>
                  <Text style={styles.meta}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
