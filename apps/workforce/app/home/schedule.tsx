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

export default function WorkforceScheduleTabScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { activeOrgId, initialize } = useHrmOrg();
  const accent = APP_ACCENTS.workforce.accent;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const today = new Date().toISOString().slice(0, 10);
  const twoWeeks = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const year = new Date().getFullYear();

  const { data: shifts = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['wf-schedule-shifts', today, twoWeeks],
    queryFn: () => hrmService.getMyShifts(today, twoWeeks),
  });

  const { data: holidays = [], refetch: refetchHolidays } = useQuery({
    queryKey: ['wf-holidays', activeOrgId, year],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getHolidays(activeOrgId!, year).catch(() => []),
  });

  const onRefresh = () => {
    void Promise.all([refetch(), refetchHolidays()]);
  };

  const upcomingHolidays = holidays.filter((h) => h.holidayDate >= today).slice(0, 5);

  return (
    <ManaAppScreen>
      <ManaTopBar title="My Schedule" subtitle="Shifts, swaps & holidays" icon="calendar" accentColor={accent} />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
      >
        <View style={s.row}>
          <ManaButton
            label="Manage Swaps"
            icon="swap-horizontal-outline"
            accentColor={accent}
            onPress={() => router.push('/hrm/shifts')}
            style={{ flex: 1 }}
          />
          <ManaButton
            label="Handover"
            variant="secondary"
            onPress={() => router.push('/hrm/handover')}
          />
          <ManaButton
            label="Open Pool"
            variant="secondary"
            onPress={() => router.push('/hrm/pool')}
          />
        </View>

        <Text style={[s.sectionTitle, { color: palette.text }]}>Next 14 Days</Text>
        {isLoading ? (
          <ManaSkeletonCard />
        ) : isError ? (
          <ManaStateCard
            kind="error"
            title="Could not load shifts"
            message="Tap Retry to fetch your roster schedule."
            actionLabel="Retry"
            onAction={() => void refetch()}
          />
        ) : shifts.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="calendar-clear-outline"
            title="No assigned shifts"
            message="Open Shift Management or Workforce Pool to inspect open roster slots."
          />
        ) : (
          shifts.map((shift) => (
            <ManaCard key={shift.id} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.rowTitle, { color: palette.text }]}>{shift.shiftName}</Text>
                <ManaBadge variant="info" label={shift.status} />
              </View>
              <Text style={[s.meta, { color: palette.textSecondary }]}>
                {shift.shiftDate} · {shift.startTime} – {shift.endTime} ({shift.breakMinutes}m break)
              </Text>
            </ManaCard>
          ))
        )}

        <Text style={[s.sectionTitle, { color: palette.text }]}>Upcoming Holidays</Text>
        {upcomingHolidays.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="sunny-outline"
            title="No upcoming holidays"
            message="Organization holidays for this year appear here."
          />
        ) : (
          upcomingHolidays.map((h) => (
            <ManaCard key={h.id} style={s.card}>
              <View style={s.rowBetween}>
                <Text style={[s.rowTitle, { color: palette.text }]}>{h.holidayName}</Text>
                <ManaBadge variant={h.isOptional ? 'neutral' : 'success'} label={h.holidayDate} />
              </View>
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg, marginTop: 4 },
  card: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { fontSize: 15, fontWeight: '700', flex: 1 },
  meta: { fontSize: 12 },
});
