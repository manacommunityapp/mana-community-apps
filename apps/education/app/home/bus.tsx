import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { schoolBusService } from '@/services/schoolBusService';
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

export default function EducationBusScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.education.accent;

  const { data: children = [], isLoading } = useQuery({
    queryKey: ['education-bus-children'],
    queryFn: () => schoolBusService.getMyChildren().catch(() => []),
  });

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="School Bus"
        subtitle="Live routes, stops & trip history"
        accentColor={accent}
        icon="bus"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {isLoading ? (
          <ManaSkeletonCard />
        ) : children.length === 0 ? (
          <ManaStateCard
            kind="empty"
            icon="bus-outline"
            title="No children registered"
            message="Link a child's school bus route to monitor live location and boarding updates."
            actionLabel="Register Child & Track"
            onAction={() => router.push('/school-bus')}
          />
        ) : (
          children.map((child) => (
            <ManaCard key={child.id} onPress={() => router.push('/school-bus')} style={s.card}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: palette.text }]}>{child.name}</Text>
                  <Text style={[s.sub, { color: palette.textMuted }]}>
                    {child.grade} · {child.schoolName}
                  </Text>
                </View>
                <ManaBadge
                  variant="info"
                  label={child.busNumber ? `Bus ${child.busNumber}` : 'Linked'}
                  icon="bus-outline"
                />
              </View>
              {child.stopName ? (
                <Text style={[s.sub, { color: palette.textSecondary }]}>Stop: {child.stopName}</Text>
              ) : null}
            </ManaCard>
          ))
        )}
        <ManaButton
          label="Open Live Bus Tracker"
          icon="navigate-outline"
          accentColor={accent}
          onPress={() => router.push('/school-bus')}
          fullWidth
        />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 12, paddingBottom: 32 },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm },
});
