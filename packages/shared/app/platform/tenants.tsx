import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  platformControlService,
  statusColor,
  type PlatformTenantHealth,
} from '@/services/platformControlService';
import { COLORS } from '@/constants/config';

export default function PlatformTenantsScreen() {
  const [tenants, setTenants] = useState<PlatformTenantHealth[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setTenants(await platformControlService.listTenants());
    } catch {
      setError('Could not load tenant health.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const visible = tenants.filter((t) => !q || t.communityName.toLowerCase().includes(q) || String(t.communityId).includes(q));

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
        <TextInput
          placeholder="Search community name or ID…"
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
          style={styles.search}
        />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <Text style={styles.meta}>Read-only status lookup ({visible.length} communities)</Text>
        {visible.map((t) => {
          const c = statusColor(t.status);
          return (
            <View key={t.communityId} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{t.communityName} #{t.communityId}</Text>
                <View style={[styles.badge, { backgroundColor: c.bg }]}>
                  <Text style={[styles.badgeText, { color: c.fg }]}>{t.status}</Text>
                </View>
              </View>
              <Text style={styles.meta}>Users: {t.residentCount} · Open issues: {t.openIssues}</Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  search: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text },
  card: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.text, flex: 1 },
  meta: { fontSize: 12, color: COLORS.textSecondary },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  errorText: { fontSize: 13, color: COLORS.error },
});
