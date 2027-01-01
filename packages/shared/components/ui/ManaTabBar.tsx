import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export interface ManaTabScreenConfig {
  name: string;
  title: string;
  icon: IoniconsName;
  hidden?: boolean;
  badge?: number;
}

export interface ManaAppTabsProps {
  tabs: ManaTabScreenConfig[];
  accentColor?: string;
}

/**
 * Shared 5-tab Expo Router bottom navigation matching Stitch's `tabs-with-icon` spec:
 * - Light & dark mode tokens from useAppTheme()
 * - Domain accent pill highlight on the active tab
 * - 44–52px touch targets and tabular numeric badges
 */
export function ManaAppTabs({ tabs, accentColor }: ManaAppTabsProps) {
  const { palette, appAccent, isDark } = useAppTheme();
  const activeColor = isDark ? palette.primary : (accentColor ?? appAccent.accent);
  const activePillBg = isDark ? palette.primaryLight : appAccent.accentLight;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.appBg },
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: palette.dockInactiveIcon,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: palette.dockBg,
          borderTopWidth: 1,
          borderTopColor: palette.dockBorder,
          height: Platform.OS === 'ios' ? 84 : 66,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarLabelStyle: {
          ...DESIGN_TYPOGRAPHY.labelSm,
          marginTop: 2,
        },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.hidden ? null : undefined,
            tabBarBadge: tab.badge && tab.badge > 0 ? tab.badge : undefined,
            tabBarBadgeStyle: {
              backgroundColor: palette.danger,
              color: palette.onError,
              fontSize: 10,
              fontWeight: '700',
            },
            tabBarIcon: ({ focused }) => (
              <View style={[s.iconPill, focused && { backgroundColor: activePillBg }]}>
                <Ionicons
                  name={focused ? tab.icon : (`${tab.icon}-outline` as IoniconsName)}
                  size={20}
                  color={focused ? activeColor : palette.dockInactiveIcon}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const s = StyleSheet.create({
  iconPill: {
    minWidth: 44,
    height: 30,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
});

export default ManaAppTabs;
