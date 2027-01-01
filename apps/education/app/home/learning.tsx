import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppScreen, ManaCard, ManaTopBar, useResponsiveLayout } from '@/components/ui';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export default function EducationLearningScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const accent = APP_ACCENTS.education.accent;

  const items: { title: string; sub: string; icon: IoniconsName; route: string }[] = [
    { title: 'School ERP & Portals', sub: 'Student, parent & teacher dashboards, exams & attendance', icon: 'school-outline', route: '/education' },
    { title: 'Academy Courses', sub: 'Browse community classes, workshops & coaching', icon: 'book-outline', route: '/academy' },
    { title: 'My Learning & Certificates', sub: 'Enrolled programs, QR check-in & digital certificates', icon: 'ribbon-outline', route: '/academy/my-learning' },
    { title: 'Instructor & Teaching Hub', sub: 'Manage rosters, attendance and host workshops', icon: 'easel-outline', route: '/academy/teaching' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Learning & Portals"
        subtitle="School portals, academy & coaching"
        accentColor={accent}
        icon="book"
        onSosPress={() => router.push('/healthguard/sos')}
      />
      <ScrollView contentContainerStyle={[s.content, { paddingHorizontal: gutter }]}>
        {items.map((item) => (
          <ManaCard key={item.route} onPress={() => router.push(item.route as never)} style={s.card}>
            <View style={[s.iconBox, { backgroundColor: isDark ? palette.primaryLight : APP_ACCENTS.education.accentLight }]}>
              <Ionicons name={item.icon} size={20} color={isDark ? palette.primary : accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[s.sub, { color: palette.textMuted }]}>{item.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </ManaCard>
        ))}
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 14, gap: 10, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...DESIGN_TYPOGRAPHY.titleMd },
  sub: { ...DESIGN_TYPOGRAPHY.bodySm, marginTop: 2 },
});
