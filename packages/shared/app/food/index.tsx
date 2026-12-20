import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';

interface FoodModuleCard {
  id: string;
  label: string;
  desc: string;
  badge?: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  route: string;
}

const FOOD_MODULES: FoodModuleCard[] = [
  {
    id: 'fresh-kitchen',
    label: 'Fresh Kitchen Meals',
    desc: 'Subscription meal plans, home-style lunch tiffins & chef bowls',
    badge: 'HOT',
    icon: 'restaurant-outline',
    color: '#DC2626',
    bg: '#FEF2F2',
    route: '/fresh-kitchen',
  },
  {
    id: 'daily-basket',
    label: 'Daily Basket',
    desc: 'Scheduled milk, farm eggs, artisan breads by 7 AM doorstep',
    badge: 'DAILY',
    icon: 'basket-outline',
    color: '#0284C7',
    bg: '#F0F9FF',
    route: '/daily-basket',
  },
  {
    id: 'home-chefs',
    label: 'Resident Home Chefs',
    desc: 'Authentic regional cuisines, weekend specials & bakes by neighbours',
    badge: 'COMMUNITY',
    icon: 'pizza-outline',
    color: '#EA580C',
    bg: '#FFF7ED',
    route: '/food/home-chefs',
  },
  {
    id: 'dining',
    label: 'Society Dining & Club',
    desc: 'Clubhouse bistro tables, event banquet catering & cafe reservations',
    icon: 'wine-outline',
    color: '#7C3AED',
    bg: '#F5F3FF',
    route: '/food/dining',
  },
  {
    id: 'slots',
    label: 'Delivery Slots',
    desc: 'View, select and reserve contactless gate delivery time windows',
    icon: 'time-outline',
    color: '#059669',
    bg: '#ECFDF5',
    route: '/food/slots',
  },
  {
    id: 'baskets',
    label: 'Recurring Subscriptions',
    desc: 'Pause, reschedule or swap items in your active household baskets',
    icon: 'cart-outline',
    color: '#2563EB',
    bg: '#EFF6FF',
    route: '/food/baskets',
  },
  {
    id: 'refunds',
    label: 'Orders & Refunds',
    desc: 'Real-time order tracker, invoice breakdown and refund history',
    icon: 'receipt-outline',
    color: '#D97706',
    bg: '#FEF3C7',
    route: '/food/refunds',
  },
];

export default function FoodHub() {
  const router = useRouter();
  const { palette } = useAppTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.dockBg }]} edges={['top']}>
      <StatusBar barStyle={palette.isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: palette.dockBg, borderBottomColor: palette.dockBorder }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Back"
          accessibilityRole="button"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={22} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Food & Dining</Text>
          <Text style={[styles.headerSubtitle, { color: palette.textSecondary }]}>
            Fresh kitchen, daily basket & home chefs
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero banner */}
        <LinearGradient
          colors={['#DC2626', '#EA580C']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>SOCIETY CULINARY ECOSYSTEM</Text>
          </View>
          <Text style={styles.heroTitle}>Food & Dining Hub</Text>
          <Text style={styles.heroDesc}>
            Enjoy daily kitchen meal subscriptions, fresh dairy baskets, verified resident home chefs, and seamless delivery slots.
          </Text>
        </LinearGradient>

        <Text style={[styles.sectionHeading, { color: palette.text }]}>Explore Dining Services</Text>

        <View style={styles.grid}>
          {FOOD_MODULES.map((card) => (
            <TouchableOpacity
              key={card.id}
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.borderLight }]}
              onPress={() => router.push(card.route as any)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={card.label}
            >
              <View style={[styles.iconWrap, { backgroundColor: card.bg }]}>
                <Ionicons name={card.icon} size={26} color={card.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardLabel, { color: palette.text }]}>{card.label}</Text>
                  {card.badge && (
                    <View style={[styles.cardBadge, { backgroundColor: card.bg }]}>
                      <Text style={[styles.cardBadgeText, { color: card.color }]}>{card.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>{card.desc}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    ...SHADOWS.sm,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: FONTS.displayBold,
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    marginTop: 1,
  },
  scroll: { padding: SPACING.md, paddingBottom: 40 },
  heroCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    ...SHADOWS.md,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    marginBottom: 8,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: FONTS.semiBold,
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontFamily: FONTS.displayBold,
    marginBottom: 6,
  },
  heroDesc: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontFamily: FONTS.regular,
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 16,
    fontFamily: FONTS.displayBold,
    marginBottom: 12,
  },
  grid: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    ...SHADOWS.sm,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  cardLabel: { fontSize: 16, fontFamily: FONTS.semiBold },
  cardBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  cardBadgeText: {
    fontSize: 9,
    fontFamily: FONTS.semiBold,
  },
  cardDesc: { fontSize: 12, fontFamily: FONTS.regular, lineHeight: 16 },
});
