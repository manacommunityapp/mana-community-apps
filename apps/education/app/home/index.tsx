import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { currentApp } from '@/platform/currentApp';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { schoolBusService } from '@/services/schoolBusService';
import { academyService } from '@/services/academyService';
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

export default function EducationHomeScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user } = useAuth();
  const accent = APP_ACCENTS.education.accent;

  const { data: children = [], isLoading: loadingBus, refetch: refetchBus } = useQuery({
    queryKey: ['education-home-children'],
    queryFn: () => schoolBusService.getMyChildren().catch(() => []),
  });

  const { data: enrollments = [], isLoading: loadingAcademy, refetch: refetchAcademy } = useQuery({
    queryKey: ['education-home-enrollments'],
    queryFn: () => academyService.getMyEnrollments().catch(() => []),
  });

  const isLoading = loadingBus || loadingAcademy;
  const primaryChild = children[0];

  const onRefresh = () => {
    void Promise.all([refetchBus(), refetchAcademy()]);
  };

  const primaryPane = (
    <View style={s.colGap}>
      <View style={s.sectionHead}>
        <Text style={[s.sectionTitle, { color: palette.text }]}>School bus</Text>
        <ManaBadge
          variant={primaryChild ? 'success' : 'neutral'}
          label={primaryChild ? 'Registered' : 'Not linked'}
          icon="bus-outline"
        />
      </View>

      {isLoading ? (
        <ManaSkeletonCard />
      ) : primaryChild ? (
        <ManaCard style={s.card}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>
                {primaryChild.name} · {primaryChild.grade}
              </Text>
              <Text style={[s.meta, { color: palette.textMuted }]}>
                {primaryChild.schoolName} {primaryChild.busNumber ? `· Bus ${primaryChild.busNumber}` : ''}
              </Text>
            </View>
            <ManaButton
              label="Track Live"
              accentColor={accent}
              onPress={() => router.push('/school-bus')}
            />
          </View>
        </ManaCard>
      ) : (
        <ManaStateCard
          kind="empty"
          icon="bus-outline"
          title="No school bus linked"
          message="Register your child's school route to view live bus tracking and drop-off alerts."
          actionLabel="Open School Bus"
          onAction={() => router.push('/school-bus')}
        />
      )}

      <Text style={[s.sectionTitle, { color: palette.text, marginTop: 4 }]}>Academy learning</Text>
      <View style={s.kpiRow}>
        <ManaMetricTile
          label="Enrolled courses"
          value={enrollments.length}
          hint="Active batches"
          tone="primary"
          onPress={() => router.push('/academy/my-learning')}
        />
        <ManaMetricTile
          label="Children linked"
          value={children.length}
          hint="Bus & portals"
          tone="success"
          onPress={() => router.push('/education')}
        />
      </View>
    </View>
  );

  const secondaryPane = (
    <View style={s.colGap}>
      <Text style={[s.sectionTitle, { color: palette.text }]}>Portals &amp; quick actions</Text>
      <ManaCard onPress={() => router.push('/education')} style={s.actionCard}>
        <Text style={[s.cardTitle, { color: palette.text }]}>Student, Parent &amp; Teacher Portals</Text>
        <Text style={[s.meta, { color: palette.textMuted }]}>
          Attendance, homework, exams, fee receipts &amp; school calendar
        </Text>
      </ManaCard>
      <ManaCard onPress={() => router.push('/academy')} style={s.actionCard}>
        <Text style={[s.cardTitle, { color: palette.text }]}>Community Academy</Text>
        <Text style={[s.meta, { color: palette.textMuted }]}>
          Browse workshops, coaching courses &amp; digital certificates
        </Text>
      </ManaCard>
      <ManaCard onPress={() => router.push('/notifications')} style={s.actionCard}>
        <Text style={[s.cardTitle, { color: palette.text }]}>School Announcements</Text>
        <Text style={[s.meta, { color: palette.textMuted }]}>
          Circulars, bus alerts and event updates
        </Text>
      </ManaCard>
    </View>
  );

  return (
    <ManaAppScreen>
      <ManaTopBar
        title={currentApp.name}
        subtitle={primaryChild ? `${primaryChild.name} (${primaryChild.grade})` : (user?.communityName || currentApp.tagline)}
        accentColor={accent}
        icon="school"
        onSosPress={() => router.push('/healthguard/sos')}
        onNotificationsPress={() => router.push('/notifications')}
        onSettingsPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={onRefresh} tintColor={accent} />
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
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  actionCard: { gap: 4 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  meta: { ...DESIGN_TYPOGRAPHY.bodySm },
});
