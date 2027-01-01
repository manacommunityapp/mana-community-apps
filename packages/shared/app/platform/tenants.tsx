import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { platformControlService, type PlatformTenantHealth } from '@/services/platformControlService';
import { useAppTheme } from '@/context/ThemeContext';
import { ManaBadge, ManaCard, ManaInput, ManaSkeletonCard, ManaStateCard } from '@/components/ui';

function tenantVariant(status?: string | null): 'success' | 'warning' | 'error' | 'neutral' {
  const s = (status ?? '').toUpperCase();
  if (s === 'UP' || s === 'HEALTHY' || s === 'ACTIVE') return 'success';
  if (s === 'DEGRADED' || s === 'WARNING') return 'warning';
  if (s === 'DOWN' || s === 'INACTIVE' || s === 'CRITICAL') return 'error';
  return 'neutral';
}

export default function PlatformTenantsScreen() {
  const { palette } = useAppTheme();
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
        <ManaInput
          icon="search-outline"
          placeholder="Search community name or ID…"
          value={query}
          onChangeText={setQuery}
        />
        {error ? (
          <ManaStateCard
            kind="error"
            title="Could not load tenants"
            message={error}
            actionLabel="Retry"
            onAction={() => void load(true)}
          />
        ) : null}
        <Text style={[styles.meta, { color: palette.textSecondary }]}>
          Read-only status lookup ({visible.length} communities)
        </Text>
        {visible.length === 0 && !error ? (
          <ManaStateCard
            kind="empty"
            icon="business-outline"
            title="No matching communities"
            message="Try another community name or numeric ID."
          />
        ) : (
          visible.map((t) => (
            <ManaCard key={t.communityId} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.title, { color: palette.text }]}>
                  {t.communityName} #{t.communityId}
                </Text>
                <ManaBadge variant={tenantVariant(t.status)} label={t.status} />
              </View>
              <Text style={[styles.meta, { color: palette.textSecondary }]}>
                Users: {t.residentCount} · Open issues: {t.openIssues}
              </Text>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 10 },
  card: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 14, fontWeight: '700', flex: 1 },
  meta: { fontSize: 12 },
});
