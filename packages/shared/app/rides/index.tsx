import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';

interface RideModuleCard {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bgColor: string;
  route: string;
  stats: string;
}

const RIDE_MODULES: RideModuleCard[] = [
  {
    id: 'commute',
    title: 'Daily Commute & Carpool',
    subtitle: 'Share rides with verified tech-park neighbors. Save fuel & tolls.',
    badge: 'COMMUNITY POOL',
    icon: 'car-sport-outline',
    color: '#0284C7',
    bgColor: '#E0F2FE',
    route: '/commute',
    stats: 'Verified Tech Routes',
  },
  {
    id: 'school-bus',
    title: 'School Bus Tracker',
    subtitle: 'Live GPS location, boarding alerts & arrival ETA notifications',
    badge: 'LIVE GPS',
    icon: 'bus-outline',
    color: '#D97706',
    bgColor: '#FEF3C7',
    route: '/school-bus',
    stats: 'Real-Time Telemetry',
  },
  {
    id: 'mobility',
    title: 'Mobility & Airport Cabs',
    subtitle: 'Pre-scheduled society airport drops, outstation cabs & city rides',
    badge: 'AIRPORT / OUTSTATION',
    icon: 'navigate-outline',
    color: '#059669',
    bgColor: '#ECFDF5',
    route: '/mobility',
    stats: 'Guaranteed Pricing',
  },
  {
    id: 'ev-charging',
    title: 'EV Charging Bays',
    subtitle: 'Find society EV charger status, slot booking & kWh consumption',
    badge: 'GREEN MOBILITY',
    icon: 'flash-outline',
    color: '#10B981',
    bgColor: '#ECFDF5',
    route: '/parking/ev-charging',
    stats: 'Smart IoT Grid',
  },
];

export default function RidesHubScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.dockBg }]} edges={['top']}>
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
          <Text style={[styles.title, { color: palette.text }]}>Rides & Commute</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Carpools, mobility & school bus telemetry
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero banner */}
        <LinearGradient
          colors={['#0D9488', '#0284C7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>SMART NEIGHBORHOOD MOBILITY</Text>
          </View>
          <Text style={styles.heroTitle}>Society Commute Network</Text>
          <Text style={styles.heroSubtitle}>
            Share office rides to tech hubs, monitor school buses with live GPS, and book verified airport mobility.
          </Text>
        </LinearGradient>

        {/* Section title */}
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Rides Services</Text>

        {/* Cards */}
        <View style={styles.cardsContainer}>
          {RIDE_MODULES.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.borderLight }]}
              onPress={() => router.push(item.route as any)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={item.title}
            >
              <View style={[styles.iconWrap, { backgroundColor: item.bgColor }]}>
                <Ionicons name={item.icon} size={28} color={item.color} />
              </View>

              <View style={styles.cardBody}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
                  {item.badge && (
                    <View style={[styles.cardBadge, { backgroundColor: item.bgColor }]}>
                      <Text style={[styles.cardBadgeText, { color: item.color }]}>{item.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]} numberOfLines={2}>
                  {item.subtitle}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={[styles.metaText, { color: item.color }]}>{item.stats}</Text>
                  <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background ?? '#FAF8FF',
  },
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
  title: {
    fontSize: 20,
    fontFamily: FONTS.displayBold,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    marginTop: 1,
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: 40,
  },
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
  heroSubtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontFamily: FONTS.regular,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.displayBold,
    marginBottom: 12,
  },
  cardsContainer: {
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cardBody: {
    flex: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: FONTS.semiBold,
  },
  cardBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  cardBadgeText: {
    fontSize: 9,
    fontFamily: FONTS.semiBold,
    letterSpacing: 0.3,
  },
  cardSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    lineHeight: 17,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
  },
});
