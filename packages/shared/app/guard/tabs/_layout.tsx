import { Tabs } from 'expo-router';
import { t } from '@/utils/i18n';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, RADIUS, SHADOWS } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import { useGateBadges } from '@/hooks/useGateBadges';

type IoniconsName = keyof typeof Ionicons.glyphMap;

function TabIcon({
  icon,
  iconFocused,
  label,
  focused,
  badgeCount,
}: {
  icon: IoniconsName;
  iconFocused: IoniconsName;
  label: string;
  focused: boolean;
  badgeCount?: number;
}) {
  const { palette, isDark } = useAppTheme();
  const activeColor = isDark ? palette.primary : GUARD_COLORS.accent;
  const activeBg = isDark ? palette.primaryLight : GUARD_COLORS.accentLight;
  const inactiveColor = palette.dockInactiveIcon;

  return (
    <View style={styles.iconWrap}>
      <View style={[styles.iconBg, focused && { backgroundColor: activeBg }]}>
        <Ionicons
          name={focused ? iconFocused : icon}
          size={22}
          color={focused ? activeColor : inactiveColor}
        />
        {badgeCount != null && badgeCount > 0 && (
          <View style={[styles.badge, { backgroundColor: palette.danger, borderColor: palette.dockBg }]}>
            <Text style={[styles.badgeText, { color: palette.onError }]}>
              {badgeCount > 99 ? '99+' : badgeCount}
            </Text>
          </View>
        )}
      </View>
      <Text style={[styles.iconLabel, { color: inactiveColor }, focused && { color: activeColor, fontFamily: 'DMSans-Bold', fontWeight: '700' }]}>
        {label}
      </Text>
    </View>
  );
}

export default function GuardTabsLayout() {
  const badges = useGateBadges();
  const { palette, isDark } = useAppTheme();
  const activeColor = isDark ? palette.primary : GUARD_COLORS.accent;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.appBg },
        tabBarStyle: [styles.tabBar, { backgroundColor: palette.dockBg, borderTopColor: palette.dockBorder, borderTopWidth: 1 }],
        tabBarShowLabel: false,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: palette.dockInactiveIcon,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="grid-outline" iconFocused="grid" label={t('guard.tabHome')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="visitors"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="people-outline" iconFocused="people" label={t('guard.tabVisitors')} focused={focused} badgeCount={badges.expected} />
          ),
        }}
      />
      <Tabs.Screen
        name="incidents"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="warning-outline" iconFocused="warning" label={t('guard.tabIncidents')} focused={focused} badgeCount={badges.openIncidents} />
          ),
        }}
      />
      <Tabs.Screen
        name="patrol"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="shield-outline" iconFocused="shield" label={t('guard.tabPatrol')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="sos"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="alert-circle-outline" iconFocused="alert-circle" label={t('guard.tabSos')} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="person-outline" iconFocused="person" label={t('guard.tabProfile')} focused={focused} />
          ),
        }}
      />
      {/* Hidden screens — navigable from dashboard, not shown in tab bar */}
      <Tabs.Screen name="attendance" options={{ href: null }} />
      <Tabs.Screen name="daily-log" options={{ href: null }} />
      <Tabs.Screen name="handover" options={{ href: null }} />
      <Tabs.Screen name="scan" options={{ href: null }} />
      <Tabs.Screen name="parcels" options={{ href: null }} />
      <Tabs.Screen name="vehicles" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: Platform.OS === 'ios' ? 88 : 68,
    paddingTop: 4,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    borderTopWidth: 0,
    backgroundColor: COLORS.surface,
    ...SHADOWS.lg,
    elevation: 16,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
    minWidth: 54,
  },
  iconBg: {
    width: 44,
    height: 32,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconBgActive: {
    backgroundColor: GUARD_COLORS.accentLight,
  },
  iconLabel: {
    fontSize: 10,
    fontFamily: 'DMSans-SemiBold', fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
    letterSpacing: 0.1,
  },
  iconLabelActive: {
    color: GUARD_COLORS.accent,
    fontFamily: 'DMSans-Bold', fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: 0,
    backgroundColor: COLORS.error,
    borderRadius: RADIUS.full,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontFamily: 'DMSans-Bold', fontWeight: '800',
  },
});
