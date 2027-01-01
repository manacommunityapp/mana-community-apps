import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { adminRoleService } from '@/services/adminService';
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

export default function ManageOverviewScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user } = useAuth();
  const accent = APP_ACCENTS.manage.accent;

  const { data: stats, isLoading: loadingStats, refetch: refetchStats } = useQuery({
    queryKey: ['manage-overview-stats'],
    queryFn: () => adminRoleService.getDashboardStats().catch(() => null),
  });

  const { data: approvals = [], isLoading: loadingApprovals, refetch: refetchApprovals } = useQuery({
    queryKey: ['manage-overview-approvals'],
    queryFn: () => adminRoleService.getApprovals().catch(() => []),
  });

  const { data: alerts = [], refetch: refetchAlerts } = useQuery({
    queryKey: ['manage-overview-alerts'],
    queryFn: () => adminRoleService.getSecurityAlerts().catch(() => []),
  });

  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
  const openAlerts = alerts.filter((a) => !a.resolved);
  const topApproval = pendingApprovals[0];

  const onRefresh = () => {
    void Promise.all([refetchStats(), refetchApprovals(), refetchAlerts()]);
  };

  const primaryPane = (
    <View style={s.colGap}>
      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          Needs decision ({pendingApprovals.length})
        </Text>
        <TouchableOpacity onPress={() => router.push('/admin-role/tabs/approvals')}>
          <Text style={[s.link, { color: isDark ? palette.primary : accent }]}>All approvals</Text>
        </TouchableOpacity>
      </View>

      {loadingApprovals ? (
        <ManaSkeletonCard />
      ) : topApproval ? (
        <ManaCard style={s.card}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{topApproval.title}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>
                {topApproval.submittedBy} · {topApproval.type}
              </Text>
            </View>
            <ManaBadge variant="warning" label="Pending" />
          </View>
          <View style={s.btnRow}>
            <ManaButton
              label="Review Queue"
              accentColor={accent}
              onPress={() => router.push('/admin-role/tabs/approvals')}
              style={{ flex: 1 }}
            />
            <ManaButton
              label="Admin Console"
              variant="secondary"
              onPress={() => router.push('/admin-role/tabs/dashboard')}
            />
          </View>
        </ManaCard>
      ) : (
        <ManaStateCard
          kind="empty"
          icon="checkmark-done-outline"
          title="No pending approvals"
          message="Member join requests, facility bookings, and procurement approvals will appear here."
          actionLabel="Open Admin Dashboard"
          onAction={() => router.push('/admin-role/tabs/dashboard')}
        />
      )}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <Text style={[s.sectionTitle, { color: palette.text }]}>Operations</Text>
      <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {[
          { title: 'Helpdesk Tickets', sub: 'Residents complaints & SLA tracking', route: '/helpdesk', icon: 'headset-outline' as const },
          { title: 'Water & IoT Meters', sub: 'Utility sub-meters & sensors', route: '/iot', icon: 'speedometer-outline' as const },
          { title: 'Procurement & POs', sub: 'RFQs, suppliers & purchase orders', route: '/procurement', icon: 'business-outline' as const },
          { title: 'Maintenance & Projects', sub: 'Generators, water & repairs', route: '/maintenance', icon: 'construct-outline' as const },
        ].map((item, idx, arr) => (
          <TouchableOpacity
            key={item.route}
            accessibilityRole="button"
            style={[
              s.groupRow,
              { borderBottomColor: palette.border },
              idx === arr.length - 1 && { borderBottomWidth: 0 },
            ]}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[s.tileIcon, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.manage.accentLight }]}>
              <Ionicons name={item.icon} size={20} color={isDark ? palette.primary : accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={currentApp.name}
        subtitle={user?.communityName ? `${user.communityName} · Estate Ops` : currentApp.tagline}
        accentColor={accent}
        icon="business"
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loadingStats} onRefresh={onRefresh} tintColor={accent} />
        }
      >
        <View style={s.kpiRow}>
          <ManaMetricTile
            label="Approvals"
            value={pendingApprovals.length}
            tone={pendingApprovals.length > 0 ? 'primary' : 'default'}
            onPress={() => router.push('/admin-role/tabs/approvals')}
          />
          <ManaMetricTile
            label="Security alerts"
            value={openAlerts.length}
            tone={openAlerts.length > 0 ? 'danger' : 'success'}
            onPress={() => router.push('/admin-role/tabs/security')}
          />
          <ManaMetricTile
            label="Open tickets"
            value={stats?.openTickets ?? 0}
            tone="warning"
            onPress={() => router.push('/helpdesk')}
          />
        </View>

        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, paddingBottom: 32, gap: 14 },
  colGap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { ...DESIGN_TYPOGRAPHY.labelMd },
  card: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm },
  btnRow: { flexDirection: 'row', gap: 10 },
  groupedCard: { borderRadius: RADIUS.lg, borderWidth: 1, overflow: 'hidden' },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 60,
  },
  tileIcon: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
});
