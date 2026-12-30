import { ANIMATED_USE_NATIVE_DRIVER } from '@/utils/animationConfig';
import React, { useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Animated,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import { currentAppOwns } from '@/platform/currentApp';

type IoniconsName = keyof typeof Ionicons.glyphMap;

interface SubModule {
  label: string;
  route: string;
  icon?: IoniconsName;
  moduleKey?: string;
}

interface Category {
  key: string;
  label: string;
  icon: IoniconsName;
  route: string;
  color: string;
  bgColor: string;
  moduleKey?: string;
  group: 'COMMUNITY' | 'SPORTS_HEALTH' | 'FOOD_MARKET' | 'MOBILITY' | 'FINANCE_ACADEMY';
  description: string;
  subModules: SubModule[];
}

export const DISCOVERY_CATEGORIES: Category[] = [
  {
    key: 'community',
    label: 'Community',
    icon: 'people',
    route: '/community',
    color: '#4F46E5',
    bgColor: '#EEF2FF',
    moduleKey: 'COMMUNITY_FEED',
    group: 'COMMUNITY',
    description: 'Events, forum, governance, polls & notices',
    subModules: [
      { label: 'Events', route: '/events', icon: 'calendar-outline', moduleKey: 'EVENTS' },
      { label: 'Forum', route: '/forum', icon: 'chatbubbles-outline', moduleKey: 'COMMUNITY_FEED' },
      { label: 'Governance', route: '/governance', icon: 'ribbon-outline', moduleKey: 'GOVERNANCE' },
      { label: 'Polls', route: '/polls', icon: 'stats-chart-outline', moduleKey: 'POLLS' },
      { label: 'Notices', route: '/notices', icon: 'newspaper-outline', moduleKey: 'NOTICES' },
    ],
  },
  {
    key: 'sports',
    label: 'Sports',
    icon: 'football',
    route: '/sports',
    color: '#D97706',
    bgColor: '#FFFBEB',
    moduleKey: 'SPORTS',
    group: 'SPORTS_HEALTH',
    description: 'Tournaments, live scores, court booking & auction',
    subModules: [
      { label: 'Tournaments', route: '/sports', icon: 'trophy-outline', moduleKey: 'SPORTS' },
      { label: 'Live Scores', route: '/sports', icon: 'radio-outline', moduleKey: 'SPORTS' },
      { label: 'Courts', route: '/facilities', icon: 'business-outline', moduleKey: 'BOOKINGS' },
      { label: 'Auction', route: '/sports/auction', icon: 'hammer-outline', moduleKey: 'SPORTS' },
    ],
  },
  {
    key: 'marketplace',
    label: 'Marketplace',
    icon: 'storefront',
    route: '/marketplace',
    color: '#7C3AED',
    bgColor: '#F5F3FF',
    moduleKey: 'MARKETPLACE',
    group: 'FOOD_MARKET',
    description: 'Buy/sell listings, live auctions, deals & group buys',
    subModules: [
      { label: 'Buy & Sell', route: '/marketplace', icon: 'pricetag-outline', moduleKey: 'MARKETPLACE' },
      { label: 'Auctions', route: '/auction', icon: 'hourglass-outline', moduleKey: 'MARKETPLACE' },
      { label: 'Deals', route: '/deals', icon: 'flame-outline', moduleKey: 'COMMUNITY_OFFERS' },
      { label: 'Group Buying', route: '/group-buying', icon: 'cart-outline', moduleKey: 'GROUP_BUYING' },
    ],
  },
  {
    key: 'food',
    label: 'Food',
    icon: 'restaurant',
    route: '/food',
    color: '#DC2626',
    bgColor: '#FEF2F2',
    moduleKey: 'FOOD_OS',
    group: 'FOOD_MARKET',
    description: 'Food delivery, fresh kitchen subscriptions & home chefs',
    subModules: [
      { label: 'Delivery', route: '/food', icon: 'bicycle-outline', moduleKey: 'FOOD_OS' },
      { label: 'Fresh Kitchen', route: '/fresh-kitchen', icon: 'restaurant-outline', moduleKey: 'FOOD_OS' },
      { label: 'Daily Basket', route: '/daily-basket', icon: 'basket-outline', moduleKey: 'FOOD_OS' },
      { label: 'Home Chefs', route: '/food/home-chefs', icon: 'pizza-outline', moduleKey: 'FOOD_OS' },
    ],
  },
  {
    key: 'grocery',
    label: 'Grocery',
    icon: 'cart',
    route: '/grocery',
    color: '#059669',
    bgColor: '#ECFDF5',
    moduleKey: 'FOOD_OS',
    group: 'FOOD_MARKET',
    description: 'Community bazaar, organic wellness baskets & farm staples',
    subModules: [
      { label: 'Bazaar', route: '/bazaar', icon: 'storefront-outline', moduleKey: 'MARKETPLACE' },
      { label: 'Wellness Basket', route: '/wellness-basket', icon: 'nutrition-outline', moduleKey: 'FOOD_OS' },
      { label: 'Daily Basket', route: '/daily-basket', icon: 'basket-outline', moduleKey: 'FOOD_OS' },
    ],
  },
  {
    key: 'health',
    label: 'Health',
    icon: 'heart',
    route: '/health',
    color: '#BE185D',
    bgColor: '#FDF2F8',
    moduleKey: 'HEALTH',
    group: 'SPORTS_HEALTH',
    description: 'Diagnostics, doctor appointments, emergency & healthguard',
    subModules: [
      { label: 'Diagnostics', route: '/health', icon: 'medkit-outline', moduleKey: 'HEALTH' },
      { label: 'HealthGuard', route: '/healthguard', icon: 'pulse-outline', moduleKey: 'HEALTH' },
      { label: 'Emergency', route: '/emergency', icon: 'alert-circle-outline', moduleKey: 'EMERGENCY' },
      { label: 'Records', route: '/health', icon: 'document-text-outline', moduleKey: 'HEALTH' },
    ],
  },
  {
    key: 'services',
    label: 'Services',
    icon: 'construct',
    route: '/services',
    color: '#0369A1',
    bgColor: '#F0F9FF',
    moduleKey: 'SERVICE_PLATFORM',
    group: 'COMMUNITY',
    description: 'Home services, domestic staff, interiors & procurement',
    subModules: [
      { label: 'Home Services', route: '/home-services', icon: 'hammer-outline', moduleKey: 'HOME_SERVICES' },
      { label: 'Domestic Staff', route: '/services', icon: 'people-outline', moduleKey: 'HOME_SERVICES' },
      { label: 'Interiors', route: '/interiors', icon: 'color-palette-outline', moduleKey: 'SERVICE_PLATFORM' },
      { label: 'Procurement', route: '/procurement', icon: 'cube-outline', moduleKey: 'COMMUNITY_MGMT' },
      { label: 'Pets', route: '/pets', icon: 'paw-outline', moduleKey: 'HOME_SERVICES' },
    ],
  },
  {
    key: 'rides',
    label: 'Rides',
    icon: 'car',
    route: '/rides',
    color: '#0D9488',
    bgColor: '#F0FDFA',
    moduleKey: 'TRIPS',
    group: 'MOBILITY',
    description: 'Carpools, mobility, airport cabs & school bus telemetry',
    subModules: [
      { label: 'Commute', route: '/commute', icon: 'car-sport-outline', moduleKey: 'TRIPS' },
      { label: 'Mobility', route: '/mobility', icon: 'navigate-outline', moduleKey: 'TRIPS' },
      { label: 'School Bus', route: '/school-bus', icon: 'bus-outline', moduleKey: 'VISITORS' },
      { label: 'EV Bays', route: '/parking/ev-charging', icon: 'flash-outline', moduleKey: 'PARKING' },
    ],
  },
  {
    key: 'trips',
    label: 'Trips',
    icon: 'airplane',
    route: '/trips',
    color: '#1D4ED8',
    bgColor: '#EFF6FF',
    moduleKey: 'TRIPS',
    group: 'MOBILITY',
    description: 'Curated experiences, flight deals, vehicle care & movies',
    subModules: [
      { label: 'Experiences', route: '/experiences', icon: 'compass-outline', moduleKey: 'EVENTS' },
      { label: 'Travel & Trips', route: '/trips', icon: 'airplane-outline', moduleKey: 'TRIPS' },
      { label: 'Vehicle Care', route: '/vehicle-care', icon: 'build-outline', moduleKey: 'HOME_SERVICES' },
      { label: 'Movies', route: '/movies', icon: 'film-outline', moduleKey: 'ENTERTAINMENT' },
    ],
  },
  {
    key: 'security',
    label: 'Security',
    icon: 'shield-checkmark',
    route: '/security',
    color: '#B45309',
    bgColor: '#FFFBEB',
    moduleKey: 'VISITORS',
    group: 'COMMUNITY',
    description: 'Gate passes, smart locks, guard desk & emergency SOS',
    subModules: [
      { label: 'Visitors', route: '/visitors', icon: 'people-outline', moduleKey: 'VISITORS' },
      { label: 'Access Control', route: '/access', icon: 'key-outline', moduleKey: 'VISITORS' },
      { label: 'Guard Desk', route: '/guard', icon: 'shield-outline', moduleKey: 'GUARDS' },
      { label: 'Safety Alerts', route: '/safety', icon: 'warning-outline', moduleKey: 'SAFETY' },
      { label: 'Parking & EV', route: '/parking', icon: 'car-outline', moduleKey: 'PARKING' },
    ],
  },
  {
    key: 'academy',
    label: 'Academy',
    icon: 'school',
    route: '/academy',
    color: '#7E22CE',
    bgColor: '#FAF5FF',
    moduleKey: 'ACADEMY',
    group: 'FINANCE_ACADEMY',
    description: 'Resident courses, certifications, job board & CPN network',
    subModules: [
      { label: 'Courses', route: '/academy', icon: 'book-outline', moduleKey: 'ACADEMY' },
      { label: 'Job Board', route: '/jobs', icon: 'briefcase-outline', moduleKey: 'JOBS' },
      { label: 'Pro Network', route: '/cpn', icon: 'share-social-outline', moduleKey: 'JOBS' },
    ],
  },
  {
    key: 'finance',
    label: 'Finance',
    icon: 'card',
    route: '/finance',
    color: '#0F766E',
    bgColor: '#CCFBF1',
    moduleKey: 'PAYMENTS',
    group: 'FINANCE_ACADEMY',
    description: 'Society dues, Mana Pay BBPS, investments, insurance & loans',
    subModules: [
      { label: 'Society Dues', route: '/finance', icon: 'receipt-outline', moduleKey: 'FINANCE_MGMT' },
      { label: 'Mana Pay', route: '/bbps', icon: 'flash-outline', moduleKey: 'PAYMENTS' },
      { label: 'Investments', route: '/mutual-funds', icon: 'trending-up-outline', moduleKey: 'PERSONAL_FINANCE' },
      { label: 'Insurance', route: '/insurance', icon: 'shield-outline', moduleKey: 'INSURANCE' },
      { label: 'Loans', route: '/loans', icon: 'cash-outline', moduleKey: 'PERSONAL_FINANCE' },
    ],
  },
];

const GROUP_FILTERS = [
  { key: 'ALL', label: 'All 12 Hubs' },
  { key: 'COMMUNITY', label: 'Living & Community' },
  { key: 'SPORTS_HEALTH', label: 'Sports & Health' },
  { key: 'FOOD_MARKET', label: 'Food & Commerce' },
  { key: 'MOBILITY', label: 'Rides & Trips' },
  { key: 'FINANCE_ACADEMY', label: 'Finance & Career' },
] as const;

function CategoryCard({ item }: { item: Category }) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () =>
    Animated.spring(scale, { toValue: 0.98, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER, speed: 30, bounciness: 0 }).start();

  const onPressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER, speed: 20, bounciness: 4 }).start();

  return (
    <Animated.View style={[{ transform: [{ scale }] }, styles.categoryCardWrapper]}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => router.push(item.route as any)}
        accessibilityLabel={item.label}
        accessibilityRole="button"
        style={[
          styles.categoryCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderLight,
          },
        ]}
      >
        {/* Card Header */}
        <View style={styles.cardTopRow}>
          <View style={[styles.categoryIconWrap, { backgroundColor: palette.isDark ? item.color + '26' : item.bgColor }]}>
            <Ionicons name={item.icon} size={26} color={item.color} />
          </View>
          <View style={styles.cardHeaderInfo}>
            <View style={styles.titleWithArrow}>
              <Text style={[styles.categoryTitle, { color: palette.text }]}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
            </View>
            <Text style={[styles.categoryDesc, { color: palette.textSecondary }]} numberOfLines={2}>
              {item.description}
            </Text>
          </View>
        </View>

        {/* Sub-module interactive pills */}
        <View style={styles.subModulesRow}>
          {item.subModules.map((sub, idx) => (
            <TouchableOpacity
              key={idx}
              style={[
                styles.subModulePill,
                {
                  backgroundColor: palette.isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: palette.borderLight,
                },
              ]}
              onPress={() => router.push(sub.route as any)}
              accessibilityRole="button"
              accessibilityLabel={`${item.label} ${sub.label}`}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              {sub.icon && (
                <Ionicons
                  name={sub.icon}
                  size={12}
                  color={item.color}
                  style={{ marginRight: 4 }}
                />
              )}
              <Text style={[styles.subModuleText, { color: palette.text }]}>{sub.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function DiscoverScreen() {
  const { hasRole, hasModule, isSuperAdmin, user } = useAuth();
  const { palette } = useAppTheme();
  const router = useRouter();

  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');

  const isAdmin = hasRole('ADMIN', 'COMMUNITY_ADMIN', 'SUPER_ADMIN');
  const isGuard = hasRole('GUARD', 'SECURITY');
  const isVendor = hasRole('VENDOR');

  // Filter 12 categories and their sub-module pills by enabled modules & group filter
  const visibleCategories = useMemo(() => {
    return DISCOVERY_CATEGORIES.filter((c) => {
      // Module check
      const moduleAllowed = !c.moduleKey || hasModule(c.moduleKey);
      if (!moduleAllowed) return false;

      // Group check
      if (selectedGroup !== 'ALL' && c.group !== selectedGroup) return false;

      return true;
    }).map((c) => ({
      ...c,
      subModules: c.subModules.filter(
        (sub) => !sub.moduleKey || hasModule(sub.moduleKey),
      ),
    }));
  }, [hasModule, user?.enabledModules, selectedGroup]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.dockBg }]} edges={['top']}>
      <StatusBar barStyle={palette.isDark ? 'light-content' : 'dark-content'} />

      {/* Main Header */}
      <View style={[styles.header, { backgroundColor: palette.dockBg, borderBottomColor: palette.dockBorder }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.title, { color: palette.text }]}>Discover</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {isGuard ? 'Security & Gate Operations' : isVendor ? 'Vendor Tools & Services' : isAdmin ? 'Administration & Community' : '12-Category Community Discovery Hub'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.aiPill, { backgroundColor: palette.primaryLight }]}
            onPress={() => router.push('/ai-chat')}
            accessibilityRole="button"
            accessibilityLabel="AI Concierge"
          >
            <Ionicons name="sparkles" size={14} color={palette.link} />
            <Text style={[styles.aiPillText, { color: palette.link }]}>AI Concierge</Text>
          </TouchableOpacity>
        </View>

        {/* Global Search Bar */}
        <TouchableOpacity
          style={[styles.searchBar, { backgroundColor: palette.surface, borderColor: palette.borderLight }]}
          onPress={() => router.push('/discover/search')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Search across community"
        >
          <Ionicons name="search" size={18} color={palette.textSecondary} style={{ marginRight: 8 }} />
          <Text style={[styles.searchPlaceholder, { color: palette.textSecondary }]}>
            Search services, events, items, food & neighbors...
          </Text>
          <View style={[styles.searchBadge, { backgroundColor: palette.surfaceSubtle }]}>
            <Text style={[styles.searchBadgeText, { color: palette.textSecondary }]}>ALL HUBS</Text>
          </View>
        </TouchableOpacity>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {GROUP_FILTERS.map((f) => {
            const isActive = selectedGroup === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isActive ? palette.primary : palette.surface,
                    borderColor: isActive ? palette.primary : palette.borderLight,
                  },
                ]}
                onPress={() => setSelectedGroup(f.key)}
                accessibilityRole="button"
                accessibilityLabel={f.label}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isActive ? '#FFFFFF' : palette.text },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content Area */}
      <ScrollView
        style={{ flex: 1, backgroundColor: palette.appBg }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Staff / Role Portals */}
        {isAdmin && (
          <View style={styles.roleSection}>
            <Text style={[styles.roleSectionTitle, { color: palette.text }]}>Admin Operations</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/admin-role/tabs/dashboard' as any)}
              >
                <Ionicons name="shield-checkmark" size={20} color={palette.isDark ? palette.link : '#1E293B'} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Admin Console</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/governance')}
              >
                <Ionicons name="ribbon" size={20} color={palette.isDark ? palette.success : '#0F766E'} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Governance</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isGuard && currentAppOwns('/guard/tabs/dashboard') && (
          <View style={styles.roleSection}>
            <Text style={[styles.roleSectionTitle, { color: palette.text }]}>Security & Gate</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/guard/tabs/dashboard' as any)}
              >
                <Ionicons name="shield" size={20} color={palette.isDark ? palette.warning : '#B45309'} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Gate Portal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/guard/walk-in' as any)}
              >
                <Ionicons name="person-add" size={20} color={palette.link} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Walk-In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/guard/cctv' as any)}
              >
                <Ionicons name="videocam" size={20} color={palette.danger} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>CCTV</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isVendor && currentAppOwns('/vendor/tabs/dashboard') && (
          <View style={styles.roleSection}>
            <Text style={[styles.roleSectionTitle, { color: palette.text }]}>Vendor Workspace</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/vendor/tabs/dashboard' as any)}
              >
                <Ionicons name="construct" size={20} color={palette.link} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Vendor Portal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleCard, { backgroundColor: palette.surfaceSubtle }]}
                onPress={() => router.push('/vendor/tabs/bookings' as any)}
              >
                <Ionicons name="calendar" size={20} color={palette.success} />
                <Text style={[styles.roleCardText, { color: palette.text }]}>Bookings</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Talent & Skills Banner */}
        <TouchableOpacity
          style={[styles.talentBanner, { backgroundColor: palette.surface, borderColor: palette.borderLight }]}
          onPress={() => router.push('/discover' as any)}
          activeOpacity={0.8}
        >
          <View style={[styles.talentIconWrap, { backgroundColor: palette.primaryLight }]}>
            <Ionicons name="people-circle-outline" size={32} color={palette.link} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.talentTitle, { color: palette.text }]}>Community Directory</Text>
              <View style={[styles.talentPill, { backgroundColor: palette.primaryLight }]}>
                <Text style={[styles.talentPillText, { color: palette.link }]}>AI MATCH</Text>
              </View>
            </View>
            <Text style={[styles.talentDesc, { color: palette.textSecondary }]}>
              Discover doctor neighbors, badminton partners, tutors & skills in your society
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={palette.link} />
        </TouchableOpacity>

        {/* 12 Category Hub Cards */}
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          {selectedGroup === 'ALL' ? '12 Core Category Hubs' : 'Category Hubs'}
        </Text>

        <View style={styles.categoryGrid}>
          {visibleCategories.map((item) => (
            <CategoryCard key={item.key} item={item} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF8FF',
  },
  header: {
    width: '100%',
    paddingHorizontal: SPACING.md,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    ...SHADOWS.sm,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 24,
    fontFamily: FONTS.displayBold,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    marginTop: 1,
  },
  aiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  aiPillText: {
    fontSize: 11,
    fontFamily: FONTS.semiBold,
    color: '#7C3AED',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 12,
    fontFamily: FONTS.regular,
  },
  searchBadge: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  searchBadgeText: {
    fontSize: 9,
    fontFamily: FONTS.semiBold,
    color: '#64748B',
    letterSpacing: 0.4,
  },
  filterScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
  },
  listContent: {
    padding: SPACING.md,
    paddingBottom: 100,
    gap: 14,
  },
  roleSection: {
    marginBottom: 6,
  },
  roleSectionTitle: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
  },
  roleCardText: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: '#1E293B',
  },
  talentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: 12,
    ...SHADOWS.sm,
  },
  talentIconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  talentTitle: {
    fontSize: 15,
    fontFamily: FONTS.semiBold,
  },
  talentPill: {
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  talentPillText: {
    fontSize: 9,
    fontFamily: FONTS.displayBold,
    color: '#7C3AED',
  },
  talentDesc: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    marginTop: 2,
    lineHeight: 15,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: FONTS.displayBold,
  },
  categoryGrid: {
    gap: 12,
  },
  categoryCardWrapper: {
    width: '100%',
  },
  categoryCard: {
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    ...SHADOWS.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryIconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardHeaderInfo: {
    flex: 1,
  },
  titleWithArrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  categoryTitle: {
    fontSize: 16,
    fontFamily: FONTS.semiBold,
  },
  categoryDesc: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    lineHeight: 16,
  },
  subModulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.04)',
  },
  subModulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  subModuleText: {
    fontSize: 11,
    fontFamily: FONTS.medium,
  },
});
