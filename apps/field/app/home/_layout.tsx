import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet } from 'react-native';
import { COLORS, RADIUS } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

const FIELD_TABS: { name: string; title: string; icon: IoniconsName }[] = [
  { name: 'index', title: 'Duty', icon: 'radio' },
  { name: 'jobs', title: 'Jobs', icon: 'briefcase' },
  { name: 'route', title: 'Route', icon: 'map' },
  { name: 'proof', title: 'Proof', icon: 'checkmark-done-circle' },
  { name: 'earnings', title: 'Earnings', icon: 'cash' },
];

export default function FieldHomeTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: s.tabBar,
        tabBarLabelStyle: s.tabLabel,
      }}
    >
      {FIELD_TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused, size }) => (
              <View style={[s.iconWrap, focused && { backgroundColor: `${COLORS.primary}1A`, borderRadius: RADIUS.full }]}>
                <Ionicons
                  name={focused ? tab.icon : (`${tab.icon}-outline` as IoniconsName)}
                  size={size - 2}
                  color={focused ? COLORS.primary : COLORS.textMuted}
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
  tabBar: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    height: 62,
    paddingBottom: 6,
  },
  tabLabel: { fontSize: 10, fontWeight: '600' },
  iconWrap: {
    width: 36,
    height: 28,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
