import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet } from 'react-native';
import { COLORS, RADIUS } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { useVendorAccess } from '@/hooks/useVendorAccess';

type IoniconsName = keyof typeof Ionicons.glyphMap;

const PARTNER_TABS: { name: string; title: string; icon: IoniconsName; financeOnly?: boolean }[] = [
  { name: 'index', title: 'Today', icon: 'today' },
  { name: 'orders', title: 'Orders', icon: 'receipt' },
  { name: 'catalog', title: 'Catalog', icon: 'pricetags' },
  { name: 'earnings', title: 'Earnings', icon: 'wallet', financeOnly: true },
  { name: 'team', title: 'Team', icon: 'people' },
];

export default function PartnerHomeTabsLayout() {
  const { canViewFinance } = useVendorAccess();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: VENDOR_COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: s.tabBar,
        tabBarLabelStyle: s.tabLabel,
      }}
    >
      {PARTNER_TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            href: tab.financeOnly && !canViewFinance ? null : undefined,
            tabBarIcon: ({ focused, size }) => (
              <View style={[s.iconWrap, focused && s.iconWrapActive]}>
                <Ionicons
                  name={focused ? tab.icon : (`${tab.icon}-outline` as IoniconsName)}
                  size={size - 2}
                  color={focused ? VENDOR_COLORS.accent : COLORS.textMuted}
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
  iconWrapActive: {
    backgroundColor: VENDOR_COLORS.accentLight,
    borderRadius: RADIUS.full,
  },
});
