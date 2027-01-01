import { useEffect } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { hrmService } from '@/services/hrmService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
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

const MANAGER_ROLES = new Set([
  'HR_ADMIN',
  'HR_MANAGER',
  'HR_LINE_MANAGER',
  'ADMIN',
  'COMMUNITY_ADMIN',
  'SUPER_ADMIN',
  'ESTATE_MANAGER',
  'FACILITY_MANAGER',
]);

function formatElapsed(firstCheckIn?: string, totalWorkMinutes?: number): string {
  if (totalWorkMinutes && totalWorkMinutes > 0) {
    const hrs = Math.floor(totalWorkMinutes / 60);
    const mins = totalWorkMinutes % 60;
    return `${hrs}h ${mins}m logged`;
  }
  if (!firstCheckIn) return 'Ready to clock in';
  const parsed = new Date(firstCheckIn);
  if (Number.isNaN(parsed.getTime())) return `In since ${firstCheckIn}`;
  const diffMin = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 60000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs}h ${mins}m active`;
}

export default function WorkforceHomeScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { roles, workforceCapabilities } = useAuth();
  const { organizations, activeOrgId, initialized, loading: orgLoading, error: orgError, initialize } = useHrmOrg();
  const accent = APP_ACCENTS.workforce.accent;
  const accentText = isDark ? palette.primary : accent;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const activeOrg = organizations.find((o) => o.id === activeOrgId);
  const isManager = [...roles, ...workforceCapabilities].some((r) => MANAGER_ROLES.has(r.toUpperCase()));
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const { data: faceCheck } = useQuery({
    queryKey: ['wf-face-check'],
    queryFn: () => hrmService.getFaceCheckStatus().catch(() => null),
  });

  const { data: todayAttendance = [], isLoading: loadingAtt, refetch: refetchAtt } = useQuery({
    queryKey: ['wf-today-att', activeOrgId, today],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyAttendance(activeOrgId!, today, today).catch(() => []),
  });

  const { data: balances = [], isLoading: loadingLeave, refetch: refetchLeave } = useQuery({
    queryKey: ['wf-leave-bal', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getLeaveBalance(activeOrgId!).catch(() => []),
  });

  const { data: payslips = [], isLoading: loadingPay, refetch: refetchPay } = useQuery({
    queryKey: ['wf-payslips', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyPayslips(activeOrgId!).catch(() => []),
  });

  const { data: shifts = [], isLoading: loadingShifts, refetch: refetchShifts } = useQuery({
    queryKey: ['wf-shifts', today, weekEnd],
    queryFn: () => hrmService.getMyShifts(today, weekEnd).catch(() => []),
  });

  const { data: pendingPage, refetch: refetchApprovals } = useQuery({
    queryKey: ['wf-manager-pending', activeOrgId],
    enabled: Boolean(activeOrgId && isManager),
    queryFn: () => hrmService.getPendingLeaveRequests(activeOrgId!, 0, 5).catch(() => null),
  });

  const latestAttendance = todayAttendance[0];
  const isPunchedIn = Boolean(latestAttendance?.firstCheckIn && !latestAttendance?.lastCheckOut);
  const isShiftDone = Boolean(latestAttendance?.firstCheckIn && latestAttendance?.lastCheckOut);
  const totalRemainingLeaves = balances.reduce((sum, b) => sum + (b.remainingBalance || 0), 0);
  const latestPayslip = payslips[0];
  const nextShift = shifts[0];
  const pendingCount = pendingPage?.totalElements ?? 0;

  const onRefresh = () => {
    void initialize(true);
    void Promise.all([refetchAtt(), refetchLeave(), refetchPay(), refetchShifts(), refetchApprovals()]);
  };

  const punchStatusBadge = isPunchedIn
    ? { variant: 'success' as const, label: 'Punched in' }
    : isShiftDone
      ? { variant: 'info' as const, label: 'Shift logged' }
      : { variant: 'neutral' as const, label: 'Off duty' };

  const primaryPane = (
    <View style={s.colGap}>
      {orgError && !activeOrgId ? (
        <ManaStateCard
          kind="error"
          title="Workforce organization unavailable"
          message={orgError}
          actionLabel="Retry"
          onAction={() => void initialize(true)}
        />
      ) : null}

      <ManaCard variant="accent" accentBorderColor={accent} style={s.card}>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[s.eyebrow, { color: accentText }]}>TODAY'S ATTENDANCE</Text>
            <Text style={[s.heroTitle, { color: palette.text }]}>
              {loadingAtt ? 'Checking punch status…' : formatElapsed(latestAttendance?.firstCheckIn, latestAttendance?.totalWorkMinutes)}
            </Text>
          </View>
          <ManaBadge variant={punchStatusBadge.variant} label={punchStatusBadge.label} />
        </View>

        <View style={s.privacyRow}>
          <Ionicons name="shield-checkmark-outline" size={14} color={palette.textMuted} />
          <Text style={[s.privacyText, { color: palette.textMuted }]}>
            {faceCheck?.workZoneSet
              ? 'Work zone active • Location captured only on punch'
              : 'Location & selfie verified only when punching'}
          </Text>
        </View>

        <View style={s.btnRow}>
          <ManaButton
            label={isPunchedIn ? (faceCheck?.faceCheckOn ? 'Punch Out (Face ID)' : 'Punch Out') : (faceCheck?.faceCheckOn ? 'Punch In (Face ID)' : 'Punch In')}
            icon="finger-print-outline"
            accentColor={accent}
            onPress={() => router.push('/hrm/punch')}
            style={{ flex: 1 }}
          />
          <ManaButton
            label="Calendar"
            variant="secondary"
            icon="calendar-outline"
            onPress={() => router.push('/hrm/attendance')}
          />
        </View>
      </ManaCard>

      <View style={s.row}>
        <ManaMetricTile
          label="Leave Balance"
          value={loadingLeave ? '…' : `${totalRemainingLeaves}d`}
          hint={balances[0]?.leaveTypeName ? `${balances[0].leaveTypeName}` : 'All types'}
          tone="primary"
          onPress={() => router.push('/hrm/leaves')}
        />
        <ManaMetricTile
          label="Payslips"
          value={loadingPay ? '…' : String(payslips.length)}
          hint={
            latestPayslip?.payrollRun
              ? `${latestPayslip.payrollRun.payrollMonth}/${latestPayslip.payrollRun.payrollYear}`
              : 'Salary records'
          }
          onPress={() => router.push('/hrm/payslips')}
        />
      </View>

      <ManaCard style={s.card}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>Self-service</Text>
        <View style={s.quickGrid}>
          {[
            { label: 'Timesheets', icon: 'time-outline' as const, route: '/hrm/timesheets' },
            { label: 'Expenses', icon: 'receipt-outline' as const, route: '/hrm/expenses' },
            { label: 'Tasks', icon: 'list-outline' as const, route: '/hrm/tasks' },
            { label: 'Skill Passport', icon: 'id-card-outline' as const, route: '/hrm/passport' },
          ].map((item) => (
            <TouchableOpacity
              key={item.route}
              style={[s.quickTile, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}
              onPress={() => router.push(item.route as never)}
            >
              <Ionicons name={item.icon} size={18} color={accentText} />
              <Text style={[s.quickLabel, { color: palette.text }]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ManaCard>
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <ManaCard style={s.card}>
        <View style={s.rowBetween}>
          <Text style={[s.sectionTitle, { color: palette.text }]}>Upcoming Shift</Text>
          <TouchableOpacity onPress={() => router.push('/hrm/shifts')}>
            <Text style={[s.link, { color: accentText }]}>Schedule</Text>
          </TouchableOpacity>
        </View>
        {loadingShifts ? (
          <ManaSkeletonCard />
        ) : nextShift ? (
          <View style={s.shiftBox}>
            <View style={s.rowBetween}>
              <Text style={[s.shiftName, { color: palette.text }]}>{nextShift.shiftName}</Text>
              <ManaBadge variant="info" label={nextShift.status} />
            </View>
            <Text style={[s.meta, { color: palette.textSecondary }]}>
              {nextShift.shiftDate} · {nextShift.startTime} – {nextShift.endTime}
            </Text>
          </View>
        ) : (
          <ManaStateCard
            kind="empty"
            icon="calendar-outline"
            title="No scheduled shifts"
            message="Upcoming roster shifts for the next 7 days appear here."
          />
        )}
      </ManaCard>

      {isManager ? (
        <ManaCard style={s.card}>
          <View style={s.rowBetween}>
            <Text style={[s.sectionTitle, { color: palette.text }]}>Manager Queue</Text>
            <ManaBadge variant={pendingCount > 0 ? 'warning' : 'success'} label={`${pendingCount} pending`} />
          </View>
          <Text style={[s.meta, { color: palette.textSecondary }]}>
            Review team leave, timesheet, and attendance exception requests.
          </Text>
          <View style={s.btnRow}>
            <ManaButton
              label="Open Approvals"
              variant="secondary"
              accentColor={accent}
              onPress={() => router.push('/hrm/approvals')}
              style={{ flex: 1 }}
            />
            <ManaButton
              label="TimeGuard"
              variant="tertiary"
              onPress={() => router.push('/hrm/timeguard')}
            />
          </View>
        </ManaCard>
      ) : null}
    </View>
  );

  return (
    <ManaAppScreen>
      <OfflineBanner />
      <ManaTopBar
        title={currentApp.name}
        subtitle={activeOrg?.organizationName || currentApp.tagline}
        icon="people"
        accentColor={accent}
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={initialized && orgLoading} onRefresh={onRefresh} />}
      >
        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, paddingBottom: 32 },
  colGap: { gap: 14 },
  card: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  heroTitle: { ...DESIGN_TYPOGRAPHY.headlineLg, marginTop: 4 },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  privacyText: { fontSize: 12, flex: 1 },
  btnRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { fontSize: 13, fontWeight: '600' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickTile: {
    width: '48%',
    minHeight: 52,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickLabel: { fontSize: 13, fontWeight: '600', flex: 1 },
  shiftBox: { gap: 4 },
  shiftName: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12 },
});
