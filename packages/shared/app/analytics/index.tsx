import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '@/constants/config';
import { analyticsHubService, type MobileAnalyticsModule } from '@/services/analyticsHubService';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function formatKpi(value: number | null, unit: string): string {
  if (value === null || value === undefined) return '—';
  if (unit === 'CURRENCY') return `₹${Math.round(value).toLocaleString('en-IN')}`;
  if (unit === 'PERCENT') return `${value.toFixed(1)}%`;
  return value.toLocaleString('en-IN');
}

export default function UnifiedAnalyticsHubScreen() {
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [selectedModuleKey, setSelectedModuleKey] = useState<string | null>(null);
  const [selectedPageKey, setSelectedPageKey] = useState<string | null>(null);

  const from = useMemo(() => daysAgoIso(rangeDays - 1), [rangeDays]);
  const to = useMemo(() => daysAgoIso(0), []);

  const modulesQuery = useQuery({
    queryKey: ['analytics-hub', 'modules'],
    queryFn: analyticsHubService.getModules,
  });

  const activeModule: MobileAnalyticsModule | undefined = useMemo(() => {
    const list = modulesQuery.data ?? [];
    if (!list.length) return undefined;
    return list.find((m) => m.key === selectedModuleKey) ?? list[0];
  }, [modulesQuery.data, selectedModuleKey]);

  const activePageKey = selectedPageKey && activeModule?.pages.some((p) => p.key === selectedPageKey)
    ? selectedPageKey
    : activeModule?.pages[0]?.key ?? null;

  const reportQuery = useQuery({
    queryKey: ['analytics-hub', 'report', activeModule?.key, activePageKey, from, to],
    queryFn: () => analyticsHubService.getReport(activeModule!.key, activePageKey!, from, to),
    enabled: Boolean(activeModule?.key && activePageKey),
  });

  if (modulesQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.muted}>Loading your analytics…</Text>
      </View>
    );
  }

  const modules = modulesQuery.data ?? [];
  if (!modules.length) {
    return (
      <View style={styles.center}>
        <Ionicons name="stats-chart-outline" size={36} color={COLORS.textMuted} />
        <Text style={styles.title}>No analytics modules available</Text>
        <Text style={styles.muted}>Your role currently has no enabled analytics reports.</Text>
      </View>
    );
  }

  const report = reportQuery.data;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.header}>Analytics Hub</Text>
      <Text style={styles.subtitle}>Role-scoped personal, workspace, and community insights</Text>

      <View style={styles.row}>
        {([7, 30, 90] as const).map((days) => (
          <Pressable key={days} style={[styles.chip, rangeDays === days && styles.chipActive]} onPress={() => setRangeDays(days)}>
            <Text style={[styles.chipText, rangeDays === days && styles.chipTextActive]}>Last {days}d</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {modules.map((m) => {
          const active = m.key === activeModule?.key;
          return (
            <Pressable
              key={m.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => {
                setSelectedModuleKey(m.key);
                setSelectedPageKey(m.pages[0]?.key ?? null);
              }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {activeModule && activeModule.pages.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {activeModule.pages.map((p) => {
            const active = p.key === activePageKey;
            return (
              <Pressable key={p.key} style={[styles.subChip, active && styles.subChipActive]} onPress={() => setSelectedPageKey(p.key)}>
                <Text style={[styles.subChipText, active && styles.subChipTextActive]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {reportQuery.isLoading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>
      ) : report ? (
        <>
          <View style={styles.grid}>
            {report.kpis.map((kpi) => (
              <View key={kpi.key} style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{kpi.label}</Text>
                <Text style={styles.kpiValue}>{formatKpi(kpi.value, kpi.unit)}</Text>
                {kpi.previous !== null ? (
                  <Text style={styles.muted}>Prev: {formatKpi(kpi.previous, kpi.unit)}</Text>
                ) : null}
              </View>
            ))}
          </View>

          {report.attention.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Attention</Text>
              {report.attention.map((item) => (
                <View key={item.key} style={styles.alertRow}>
                  <Text style={styles.alertText}>{item.label}</Text>
                  <Text style={styles.alertCount}>{item.count}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {report.charts.map((chart) => (
            <View key={chart.key} style={styles.section}>
              <Text style={styles.sectionTitle}>{chart.title}</Text>
              {chart.points.slice(0, 8).map((pt, idx) => (
                <View key={`${chart.key}-${idx}`} style={styles.pointRow}>
                  <Text style={styles.pointLabel}>{pt.label}</Text>
                  <Text style={styles.pointVal}>{pt.values.map((v) => formatKpi(v, chart.unit)).join(' / ')}</Text>
                </View>
              ))}
            </View>
          ))}

          {report.notes.map((note, idx) => (
            <Text key={idx} style={styles.note}>{note}</Text>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  header: { fontSize: 22, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted },
  title: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  row: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  chipTextActive: { color: '#FFFFFF' },
  subChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  subChipActive: { backgroundColor: '#DCFCE7' },
  subChipText: { fontSize: 12, color: COLORS.textMuted },
  subChipTextActive: { color: '#047857', fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  kpiLabel: { fontSize: 12, color: COLORS.textMuted },
  kpiValue: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  section: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  alertRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  alertText: { fontSize: 13, color: COLORS.text, flex: 1 },
  alertCount: { fontSize: 13, fontWeight: '700', color: '#B45309' },
  pointRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  pointLabel: { fontSize: 12, color: COLORS.textMuted },
  pointVal: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  note: { fontSize: 11, color: COLORS.textMuted, fontStyle: 'italic' },
});
