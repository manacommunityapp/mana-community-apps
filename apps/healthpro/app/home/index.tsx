import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { healthService } from '@/services/healthService';
import { healthGuardService } from '@/services/healthGuardService';
import { healthIntelligenceService } from '@/services/healthIntelligenceService';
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

export default function HealthProInboxScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user } = useAuth();
  const accent = APP_ACCENTS.healthpro.accent;

  const { data: appointments = [], isLoading: loadingAppts, refetch: refetchAppts } = useQuery({
    queryKey: ['healthpro-inbox-appointments'],
    queryFn: () => healthService.getDoctorAppointments().catch(() => []),
  });

  const { data: activeIncident, refetch: refetchIncident } = useQuery({
    queryKey: ['healthpro-inbox-incident'],
    queryFn: () => healthGuardService.getActiveIncident().catch(() => null),
  });

  const { data: sharedRecords = [], refetch: refetchShared } = useQuery({
    queryKey: ['healthpro-inbox-shared'],
    queryFn: () => healthIntelligenceService.listSharedWithMe().catch(() => []),
  });

  const pendingAppts = appointments.filter((a) => a.status === 'REQUESTED' || a.status === 'CONFIRMED');
  const nextAppt = pendingAppts[0];

  const onRefresh = () => {
    void Promise.all([refetchAppts(), refetchIncident(), refetchShared()]);
  };

  const primaryPane = (
    <View style={s.colGap}>
      {activeIncident ? (
        <View style={[s.urgentBanner, { backgroundColor: palette.dangerLight, borderColor: palette.danger }]}>
          <View style={{ flex: 1 }}>
            <View style={s.rowGap}>
              <Ionicons name="warning" size={16} color={palette.onErrorContainer} />
              <Text style={[s.urgentTitle, { color: palette.onErrorContainer }]}>
                Active Incident · {activeIncident.triggerType || activeIncident.severity || 'Medical Alert'}
              </Text>
            </View>
            <Text style={[s.urgentSub, { color: palette.onErrorContainer }]}>
              {activeIncident.locationAddress || activeIncident.description || 'Responder dispatch active'}
            </Text>
          </View>
          <ManaButton
            label="Respond"
            variant="destructive"
            onPress={() => router.push('/healthguard/responder')}
          />
        </View>
      ) : null}

      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>
          Action required ({pendingAppts.length})
        </Text>
        <TouchableOpacity onPress={() => router.push('/health/provider')}>
          <Text style={[s.link, { color: isDark ? palette.primary : accent }]}>All appointments</Text>
        </TouchableOpacity>
      </View>

      {loadingAppts ? (
        <ManaSkeletonCard />
      ) : nextAppt ? (
        <ManaCard style={s.card}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{nextAppt.patientName}</Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>
                {nextAppt.slotTime} · {nextAppt.mode} · ₹{nextAppt.fee}
              </Text>
            </View>
            <ManaBadge
              variant={nextAppt.status === 'REQUESTED' ? 'warning' : 'success'}
              label={nextAppt.status === 'REQUESTED' ? 'New request' : 'Confirmed'}
            />
          </View>
          {nextAppt.note ? (
            <Text style={[s.meta, { color: palette.textSecondary }]} numberOfLines={2}>
              {nextAppt.note}
            </Text>
          ) : null}
          <View style={s.btnRow}>
            <ManaButton
              label="Open Workspace"
              accentColor={accent}
              onPress={() => router.push('/health/provider')}
              style={{ flex: 1 }}
            />
            <ManaButton
              label="Care Ops"
              variant="secondary"
              onPress={() => router.push('/healthcare')}
            />
          </View>
        </ManaCard>
      ) : (
        <ManaStateCard
          kind="empty"
          icon="medkit-outline"
          title="Clinical inbox is clear"
          message="New patient appointments, follow-up tasks, and emergency alerts will appear here."
          actionLabel="Open Provider Workspace"
          onAction={() => router.push('/health/provider')}
        />
      )}
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <View style={s.kpiRow}>
        <ManaMetricTile
          label="Appointments"
          value={appointments.length}
          hint={`${pendingAppts.length} active`}
          tone="primary"
          onPress={() => router.push('/health/provider')}
        />
        <ManaMetricTile
          label="Consented records"
          value={sharedRecords.length}
          hint="Shared with you"
          tone="success"
          onPress={() => router.push('/health/provider')}
        />
      </View>

      <Text style={[s.sectionTitle, { color: palette.text, marginTop: 4 }]}>Care operations</Text>
      <View style={[s.groupedCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {[
          { title: 'Referrals & Follow-ups', sub: 'Specialist referrals and prescription follow-ups', route: '/healthcare/referrals', icon: 'git-merge-outline' as const },
          { title: 'Diagnostics SLA', sub: 'Track lab report delivery and turnarounds', route: '/healthcare/diagnostics', icon: 'flask-outline' as const },
          { title: 'Emergency Responder', sub: 'Assigned community emergency cases', route: '/healthguard/responder', icon: 'alert-circle-outline' as const },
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
            <View style={[s.tileIcon, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.healthpro.accentLight }]}>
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
        subtitle={user?.fullName ? `${user.fullName} · Care Team` : currentApp.tagline}
        accentColor={accent}
        icon="medkit"
        statusBadge={{ label: 'On duty', variant: 'info', icon: 'shield-checkmark-outline' }}
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loadingAppts} onRefresh={onRefresh} tintColor={accent} />
        }
      >
        <ManaTabletSplit primary={primaryPane} secondary={secondaryPane} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, paddingBottom: 32 },
  colGap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  link: { ...DESIGN_TYPOGRAPHY.labelMd },
  urgentBanner: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  urgentTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  urgentSub: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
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
