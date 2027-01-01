import { useEffect } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { hrmService } from '@/services/hrmService';
import {
  ManaAppScreen,
  ManaBadge,
  ManaButton,
  ManaCard,
  ManaSkeletonCard,
  ManaStateCard,
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function WorkforceRequestsTabScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { activeOrgId, initialize } = useHrmOrg();
  const accent = APP_ACCENTS.workforce.accent;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const { data: leavesPage, isLoading: loadingLeaves, refetch: refetchLeaves } = useQuery({
    queryKey: ['wf-my-leaves', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyLeaveRequests(activeOrgId!, 0, 10).catch(() => null),
  });

  const { data: claimsPage, isLoading: loadingClaims, refetch: refetchClaims } = useQuery({
    queryKey: ['wf-my-claims', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyClaims(activeOrgId!).catch(() => null),
  });

  const leaveRequests = leavesPage?.content ?? [];
  const claims = claimsPage?.content ?? [];

  const onRefresh = () => {
    void Promise.all([refetchLeaves(), refetchClaims()]);
  };

  return (
    <ManaAppScreen>
      <ManaTopBar title="Requests" subtitle="Leaves, expenses & tasks" icon="document-text" accentColor={accent} />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
      >
        <View style={s.row}>
          <ManaButton
            label="Apply Leave"
            icon="briefcase-outline"
            accentColor={accent}
            onPress={() => router.push('/hrm/leaves')}
            style={{ flex: 1 }}
          />
          <ManaButton
            label="Submit Expense"
            variant="secondary"
            icon="receipt-outline"
            onPress={() => router.push('/hrm/expenses')}
            style={{ flex: 1 }}
          />
        </View>
        <ManaButton
          label="View Assigned Tasks"
          variant="tertiary"
          icon="list-outline"
          onPress={() => router.push('/hrm/tasks')}
        />

        <Text style={[s.sectionTitle, { color: palette.text }]}>Recent Leave Requests</Text>
        {loadingLeaves ? (
          <ManaSkeletonCard />
        ) : leaveRequests.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="briefcase-outline"
            title="No leave requests"
            message="Submitted leave applications and their approval status appear here."
          />
        ) : (
          leaveRequests.slice(0, 5).map((req) => (
            <ManaCard key={req.id} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.rowTitle, { color: palette.text }]}>{req.leaveTypeName}</Text>
                <ManaBadge
                  variant={
                    req.approvalStatus === 'APPROVED'
                      ? 'success'
                      : req.approvalStatus === 'REJECTED'
                        ? 'error'
                        : 'warning'
                  }
                  label={req.approvalStatus}
                />
              </View>
              <Text style={[s.meta, { color: palette.textSecondary }]}>
                {req.fromDate} → {req.toDate} ({req.totalDays}d)
              </Text>
            </ManaCard>
          ))
        )}

        <Text style={[s.sectionTitle, { color: palette.text }]}>Expense Claims</Text>
        {loadingClaims ? (
          <ManaSkeletonCard />
        ) : claims.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="receipt-outline"
            title="No expense claims"
            message="Draft and submitted expense reimbursements appear here."
          />
        ) : (
          claims.slice(0, 5).map((c) => (
            <ManaCard key={c.id} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.rowTitle, { color: palette.text }]}>{c.claimTitle}</Text>
                <ManaBadge
                  variant={c.status === 'APPROVED' || c.status === 'REIMBURSED' ? 'success' : c.status === 'REJECTED' ? 'error' : 'info'}
                  label={c.status}
                />
              </View>
              <Text style={[s.meta, { color: palette.textSecondary }]}>
                {c.claimDate} · ₹{Number(c.totalAmount || 0).toLocaleString('en-IN')}
              </Text>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 10 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg, marginTop: 4 },
  card: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  meta: { fontSize: 12 },
});
