import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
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
  ManaTopBar,
  useResponsiveLayout,
} from '@/components/ui';

export default function WorkforceProfileTabScreen() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const { user, logout } = useAuth();
  const { organizations, activeOrgId, setActiveOrgId, initialize } = useHrmOrg();
  const accent = APP_ACCENTS.workforce.accent;
  const accentText = isDark ? palette.primary : accent;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const { data: employee } = useQuery({
    queryKey: ['wf-my-profile', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => hrmService.getMyProfile(activeOrgId!).catch(() => null),
  });

  const links = [
    { title: 'HR Profile', subtitle: 'Employment & emergency info', icon: 'person-outline' as const, route: '/hrm/profile' },
    { title: 'Payslips & Tax', subtitle: 'Salary slips & TDS regime', icon: 'calculator-outline' as const, route: '/hrm/tax-declaration' },
    { title: 'Skill Passport', subtitle: 'Verified skills & credentials', icon: 'id-card-outline' as const, route: '/hrm/passport' },
    { title: 'Job Board', subtitle: 'Internal openings & applications', icon: 'briefcase-outline' as const, route: '/hrm/jobs' },
    { title: 'Analytics Hub', subtitle: 'Personal attendance insights', icon: 'stats-chart-outline' as const, route: '/analytics' },
    { title: 'App Settings', subtitle: 'Theme, security & preferences', icon: 'settings-outline' as const, route: '/settings' },
  ];

  return (
    <ManaAppScreen>
      <ManaTopBar
        title="Profile & Tools"
        subtitle={employee ? `${employee.firstName} ${employee.lastName} · ${employee.employeeCode}` : user?.name || 'Workforce'}
        icon="person"
        accentColor={accent}
        rightSlot={
          <TouchableOpacity onPress={toggleTheme} style={s.themeBtn} accessibilityLabel="Toggle dark theme">
            <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={[s.scroll, { paddingHorizontal: gutter }]}>
        {organizations.length > 1 ? (
          <ManaCard style={s.card}>
            <Text style={[s.sectionTitle, { color: palette.text }]}>Active Organization</Text>
            <View style={s.orgList}>
              {organizations.map((org) => {
                const selected = org.id === activeOrgId;
                return (
                  <TouchableOpacity
                    key={org.id}
                    onPress={() => void setActiveOrgId(org.id)}
                    style={[
                      s.orgRow,
                      {
                        borderColor: selected ? accent : palette.border,
                        backgroundColor: selected ? palette.primaryLight : palette.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={[s.orgName, { color: palette.text }]}>{org.organizationName}</Text>
                    {selected ? <ManaBadge variant="info" label="Active" /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ManaCard>
        ) : null}

        <ManaCard style={s.listCard}>
          {links.map((item, idx) => (
            <TouchableOpacity
              key={item.route}
              onPress={() => router.push(item.route as never)}
              style={[s.linkRow, idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border }]}
            >
              <Ionicons name={item.icon} size={20} color={accentText} />
              <View style={{ flex: 1 }}>
                <Text style={[s.linkTitle, { color: palette.text }]}>{item.title}</Text>
                <Text style={[s.meta, { color: palette.textSecondary }]}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          ))}
        </ManaCard>

        <ManaButton label="Sign out" variant="destructive" icon="log-out-outline" onPress={() => void logout()} />
      </ScrollView>
    </ManaAppScreen>
  );
}

const s = StyleSheet.create({
  scroll: { paddingVertical: 14, gap: 14, paddingBottom: 32 },
  themeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 14, gap: 10 },
  listCard: { overflow: 'hidden' },
  sectionTitle: { ...DESIGN_TYPOGRAPHY.titleLg },
  orgList: { gap: 8 },
  orgRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 10, borderWidth: 1 },
  orgName: { fontSize: 14, fontWeight: '600' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  linkTitle: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
});
