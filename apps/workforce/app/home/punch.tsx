import { useEffect } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { hrmService } from '@/services/hrmService';
import { OfflineBanner } from '@/components/common/OfflineBanner';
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

export default function WorkforcePunchTabScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { activeOrgId, initialize } = useHrmOrg();
  const accent = APP_ACCENTS.workforce.accent;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const toDate = new Date().toISOString().slice(0, 10);
  const fromDate = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const { data: faceCheck, refetch: refetchFace } = useQuery({
    queryKey: ['wf-face-check'],
    queryFn: () => hrmService.getFaceCheckStatus().catch(() => null),
  });

  const { data: history = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['wf-att-week', activeOrgId, fromDate, toDate],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyAttendance(activeOrgId!, fromDate, toDate),
  });

  const onRefresh = () => {
    void Promise.all([refetchFace(), refetch()]);
  };

  return (
    <ManaAppScreen>
      <OfflineBanner />
      <ManaTopBar title="Punch & Attendance" subtitle="Verified clock-in history" icon="finger-print" accentColor={accent} />
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
      >
        <ManaCard variant="accent" accentBorderColor={accent} style={s.card}>
          <Text style={[s.cardTitle, { color: palette.text }]}>Verification Readiness</Text>
          <View style={s.badgeRow}>
            <ManaBadge
              variant={faceCheck?.workZoneSet ? 'success' : 'neutral'}
              label={faceCheck?.workZoneSet ? 'Work Zone Set' : 'Any Zone'}
            />
            <ManaBadge
              variant={faceCheck?.faceCheckOn ? (faceCheck.faceRegistered ? 'success' : 'warning') : 'neutral'}
              label={
                faceCheck?.faceCheckOn
                  ? faceCheck.faceRegistered
                    ? 'Face ID Ready'
                    : 'Face Setup Needed'
                  : 'Standard Selfie'
              }
            />
          </View>
          <ManaButton
            label="Open Punch Camera"
            icon="camera-outline"
            accentColor={accent}
            onPress={() => router.push('/hrm/punch')}
          />
          <View style={s.row}>
            <ManaButton
              label="Monthly Calendar"
              variant="secondary"
              onPress={() => router.push('/hrm/attendance')}
              style={{ flex: 1 }}
            />
            <ManaButton
              label="Timesheets"
              variant="secondary"
              onPress={() => router.push('/hrm/timesheets')}
              style={{ flex: 1 }}
            />
          </View>
        </ManaCard>

        <Text style={[s.sectionTitle, { color: palette.text }]}>Last 7 Days</Text>
        {isLoading ? (
          <ManaSkeletonCard />
        ) : isError ? (
          <ManaStateCard
            kind="error"
            title="Could not load attendance"
            message="Pull down or tap Retry to refresh punch records."
            actionLabel="Retry"
            onAction={() => void refetch()}
          />
        ) : history.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="time-outline"
            title="No recent punches"
            message="Your check-in and check-out timestamps appear here."
          />
        ) : (
          history.map((rec) => (
            <ManaCard key={rec.id} style={s.rowCard}>
              <View style={{ flex: 1 }}>
                <Text style={[s.rowTitle, { color: palette.text }]}>{rec.attendanceDate}</Text>
                <Text style={[s.meta, { color: palette.textSecondary }]}>
                  In: {rec.firstCheckIn ? rec.firstCheckIn.slice(11, 16) : '—'} · Out:{' '}
                  {rec.lastCheckOut ? rec.lastCheckOut.slice(11, 16) : '—'}
                </Text>
              </View>
              <ManaBadge
                variant={
                  rec.attendanceStatus === 'PRESENT'
                    ? 'success'
                    : rec.attendanceStatus === 'ABSENT'
                      ? 'error'
                      : 'neutral'
                }
                label={rec.attendanceStatus}
              />
            </ManaCard>
          ))
        )}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 12, paddingBottom: 32 },
  card: { padding: 16, gap: 12 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg, marginTop: 4 },
  rowCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
});
