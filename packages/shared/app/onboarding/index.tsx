import { ANIMATED_USE_NATIVE_DRIVER } from '@/utils/animationConfig';
import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Animated, StatusBar, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { FONTS, SHADOWS, RADIUS } from '@/constants/config';
import {
  platformPublicService,
  DEFAULT_PUBLIC_OVERVIEW,
  formatPublicCount,
} from '@/services/platformPublicService';

export default function WelcomeScreen() {
  const router = useRouter();

  const {
    data: overview = DEFAULT_PUBLIC_OVERVIEW,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['public-platform-overview'],
    queryFn: () => platformPublicService.getOverview(),
    staleTime: 60_000,
    retry: 1,
  });

  const featuredSocieties = overview.featuredSocieties;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 650, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
      Animated.timing(slideAnim, { toValue: 0, duration: 550, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 2400, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2400, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
      ]),
    ).start();
  }, [fadeAnim, pulseAnim, slideAnim]);

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#09071E', '#13103A', '#1E1B4B', '#312E81', '#4338CA']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={s.ambientGlowTop} />
      <View style={s.ambientGlowCenter} />
      <View style={s.ambientGlowBottom} />

      <SafeAreaView style={s.safeArea} edges={['top', 'bottom']}>
        {/* ── Top Utility Bar ── */}
        <Animated.View style={[s.topBar, { opacity: fadeAnim }]}>
          <View style={s.societyPill}>
            <View
              style={[
                s.societyPillDot,
                { backgroundColor: overview.isLive ? '#10B981' : '#94A3B8' },
              ]}
            />
            <Text style={s.societyPillText} numberOfLines={1}>
              {overview.topBadgeText}
            </Text>
          </View>

          <TouchableOpacity
            style={s.tourBtn}
            onPress={() => router.push('/onboarding/tour')}
            activeOpacity={0.8}
          >
            <Text style={s.tourIcon} accessibilityElementsHidden>
              ✦
            </Text>
            <Text style={s.tourBtnText}>App Tour</Text>
          </TouchableOpacity>
        </Animated.View>

        <ScrollView
          style={s.bodyScroll}
          contentContainerStyle={s.pageBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Hero Brand Emblem & Typography ── */}
          <Animated.View
            style={[
              s.heroSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={s.emblemWrapper}>
              <Animated.View
                style={[
                  s.emblemGlow,
                  { transform: [{ scale: pulseAnim }] },
                ]}
              />
              <LinearGradient
                colors={['#3730A3', '#4F46E5', '#7C3AED']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.emblemBox}
              >
                <Image
                  source={require('../../assets/icon.png')}
                  style={s.emblemImg}
                  resizeMode="cover"
                />
              </LinearGradient>
            </View>

            <View style={s.titleWrap}>
              <View style={s.badgeCapsule}>
                <Text style={s.badgeCapsuleText}>✦ {overview.heroCapsuleText} ✦</Text>
              </View>
              <Text style={s.heroTitle}>{overview.heroTitle}</Text>
              <Text style={s.heroSub} numberOfLines={2}>
                {overview.heroSubtitle}
              </Text>
            </View>
          </Animated.View>

          {/* ── Live Community Pulse ── */}
          <Animated.View style={[s.pulseCardWrap, { opacity: fadeAnim }]}>
            <View style={s.pulseCard}>
              <View style={s.pulseStatsRow}>
                <View style={s.pulseStatCol}>
                  <View style={s.pulseIconRow}>
                    <Text style={{ color: '#60A5FA', fontSize: 12 }}>●</Text>
                    <Text style={s.pulseStatLabel}>RESIDENTS</Text>
                  </View>
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#93C5FD" style={{ marginTop: 2 }} />
                  ) : (
                    <Text style={s.pulseStatValue}>{formatPublicCount(overview.totalResidents)}</Text>
                  )}
                </View>

                <View style={s.pulseDivider} />

                <View style={s.pulseStatCol}>
                  <View style={s.pulseIconRow}>
                    <Text style={{ color: '#FBBF24', fontSize: 12 }}>▦</Text>
                    <Text style={s.pulseStatLabel}>SOCIETIES</Text>
                  </View>
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FDE68A" style={{ marginTop: 2 }} />
                  ) : (
                    <Text style={s.pulseStatValue}>{formatPublicCount(overview.totalSocieties)}</Text>
                  )}
                </View>

                <View style={s.pulseDivider} />

                <View style={s.pulseStatCol}>
                  <View style={s.pulseIconRow}>
                    <Text style={{ color: '#34D399', fontSize: 12 }}>●</Text>
                    <Text style={s.pulseStatLabel}>CITIES</Text>
                  </View>
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#6EE7B7" style={{ marginTop: 2 }} />
                  ) : (
                    <Text style={s.pulseStatValue}>{formatPublicCount(overview.totalCities)}</Text>
                  )}
                </View>
              </View>

              <View style={s.pulseTrustStrip}>
                <View style={s.trustItem}>
                  <Text style={{ color: '#10B981', fontSize: 11 }}>✓</Text>
                  <Text style={s.trustText}>{overview.securityLabel}</Text>
                </View>
                <TouchableOpacity
                  style={s.livePill}
                  onPress={() => { void refetch(); }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh community status"
                >
                  <View style={[s.liveDot, { backgroundColor: overview.isLive ? '#10B981' : '#94A3B8' }]} />
                  <Text style={s.livePillText}>
                    {isRefetching ? 'Refreshing…' : overview.isLive ? 'Live metrics' : 'Offline'}
                  </Text>
                  <Text style={{ color: '#CBD5E1', fontSize: 10 }}>↻</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>

          {/* ── Primary actions ── */}
          <Animated.View style={[s.actionDeck, { opacity: fadeAnim }]}>
            <TouchableOpacity
              style={s.primaryBtn}
              onPress={() => router.push('/onboarding/account')}
              activeOpacity={0.9}
            >
              <View style={s.primaryBtnContent}>
                <View style={{ flex: 1 }}>
                  <Text style={s.primaryBtnTitle}>Get Started</Text>
                  <Text style={s.primaryBtnSub} numberOfLines={1}>
                    New resident? Join with society invite code
                  </Text>
                </View>
                <LinearGradient
                  colors={['#4F46E5', '#7C3AED']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={s.primaryBtnIconCircle}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 16 }}>→</Text>
                </LinearGradient>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/auth/login')}
              activeOpacity={0.88}
              style={s.signInBtnOuter}
            >
              <LinearGradient
                colors={['rgba(99, 102, 241, 0.36)', 'rgba(139, 92, 246, 0.24)', 'rgba(49, 46, 129, 0.55)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.signInBtnGrad}
              >
                <LinearGradient
                  colors={['#6366F1', '#8B5CF6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={s.signInIconBadge}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 18 }}>↪</Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={s.signInBtnTitle}>Sign In to Existing Account</Text>
                  <Text style={s.signInBtnSub} numberOfLines={1}>
                    Already a member? Access your flat, pass & dues
                  </Text>
                </View>
                <View style={s.signInArrowPill}>
              <Text style={{ color: '#E0E7FF', fontSize: 15 }}>›</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            <View style={s.footerMetaRow}>
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 9 }}>◆</Text>
              <Text style={s.footerMetaText} numberOfLines={1}>
                {overview.certificationNote}
              </Text>
            </View>
          </Animated.View>

          {/* ── Active Societies from Database (Compact Horizontal Strip) ── */}
          {featuredSocieties.length > 0 && (
            <Animated.View style={[s.societiesSection, { opacity: fadeAnim }]}>
              <View style={s.sectionHeaderRow}>
                <Text style={s.sectionTitle}>ACTIVE COMMUNITIES</Text>
                <Text style={s.sectionCounter}>{featuredSocieties.length} featured</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.societiesScroll}
              >
                {featuredSocieties.map((soc) => {
                  const metaParts = [
                    soc.area || soc.city,
                    typeof soc.residentCount === 'number' && soc.residentCount > 0
                      ? `${soc.residentCount.toLocaleString('en-IN')} residents`
                      : soc.type || null,
                  ].filter(Boolean);
                  return (
                    <View key={soc.id} style={s.societyChipCard}>
                      <View style={s.societyAvatar}>
                        <Text style={{ color: '#A5B4FC', fontSize: 13 }}>▦</Text>
                      </View>
                      <View style={s.societyChipBody}>
                        <Text style={s.societyChipName} numberOfLines={1}>
                          {soc.name}
                        </Text>
                        <Text style={s.societyChipMeta} numberOfLines={1}>
                          {metaParts.join(' · ') || 'Verified society'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </Animated.View>
          )}

        </ScrollView>

      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09071E',
  },
  safeArea: {
    flex: 1,
  },
  bodyScroll: {
    flex: 1,
  },
  pageBody: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    gap: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },

  ambientGlowTop: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(99, 102, 241, 0.22)',
  },
  ambientGlowCenter: {
    position: 'absolute',
    top: 240,
    left: -80,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
  },
  ambientGlowBottom: {
    position: 'absolute',
    bottom: -50,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(79, 70, 229, 0.20)',
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 10,
  },
  societyPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  societyPillDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  societyPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#E2E8F0',
    fontFamily: FONTS.medium,
  },
  tourBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  tourIcon: { color: '#FBBF24', fontSize: 13, lineHeight: 14 },
  tourBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FDE68A',
    fontFamily: FONTS.bold,
  },

  heroSection: {
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 4,
  },
  emblemWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emblemGlow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 32,
    backgroundColor: 'rgba(99, 102, 241, 0.45)',
  },
  emblemBox: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  emblemImg: {
    width: 102,
    height: 102,
  },
  titleWrap: {
    alignItems: 'center',
    gap: 7,
  },
  badgeCapsule: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  badgeCapsuleText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#C7D2FE',
    letterSpacing: 0.8,
    fontFamily: FONTS.displayBold,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    fontFamily: FONTS.displayEB,
    textAlign: 'center',
  },
  heroSub: {
    fontSize: 13,
    color: '#C7D2FE',
    textAlign: 'center',
    lineHeight: 19,
    fontFamily: FONTS.regular,
    maxWidth: 300,
  },

  // Live Pulse Card
  pulseCardWrap: {
    paddingHorizontal: 16,
  },
  pulseCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'center',
    gap: 6,
  },
  pulseStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  pulseStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  pulseIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  pulseStatLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#A5B4FC',
    fontFamily: FONTS.bold,
  },
  pulseStatValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    fontFamily: FONTS.displayEB,
  },
  pulseDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  pulseTrustStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trustText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#E2E8F0',
    fontFamily: FONTS.semiBold,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  livePillText: {
    fontSize: 9,
    color: '#CBD5E1',
    fontFamily: FONTS.medium,
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
    marginBottom: 3,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.7,
    fontFamily: FONTS.bold,
  },
  sectionCounter: {
    fontSize: 9,
    fontWeight: '700',
    color: '#A5B4FC',
    fontFamily: FONTS.medium,
  },

  // Active Societies Compact Strip
  societiesSection: {
    paddingLeft: 16,
    paddingRight: 16,
    gap: 4,
  },
  societiesScroll: {
    gap: 8,
  },
  societyChipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 205,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  societyAvatar: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(99, 102, 241, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  societyChipBody: {
    flex: 1,
    gap: 1,
  },
  societyChipName: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
  },
  societyChipMeta: {
    fontSize: 9.5,
    color: '#CBD5E1',
    fontFamily: FONTS.regular,
  },

  // Action Deck
  actionDeck: {
    paddingHorizontal: 16,
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 17,
    justifyContent: 'center',
    ...SHADOWS.lg,
  },
  primaryBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  primaryBtnTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E1B4B',
    fontFamily: FONTS.displayEB,
    letterSpacing: -0.2,
  },
  primaryBtnSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
    fontFamily: FONTS.medium,
  },
  primaryBtnIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  signInBtnOuter: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(165, 180, 252, 0.45)',
    ...SHADOWS.md,
  },
  signInBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  signInIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInBtnTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    letterSpacing: -0.1,
  },
  signInBtnSub: {
    fontSize: 10,
    color: '#C7D2FE',
    marginTop: 1,
    fontFamily: FONTS.regular,
  },
  signInArrowPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  footerMetaText: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: FONTS.regular,
  },
});
