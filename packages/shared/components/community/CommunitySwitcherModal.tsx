import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FONTS, RADIUS, SHADOWS, COLORS } from '@/constants/config';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import {
  fetchMyCommunities,
  type CommunityRoleContext,
} from '@/services/communityContextService';

interface CommunitySwitcherModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenJoinCommunity?: () => void;
}

export function CommunitySwitcherModal({
  visible,
  onClose,
  onOpenJoinCommunity,
}: CommunitySwitcherModalProps) {
  const { palette } = useAppTheme();
  const qc = useQueryClient();
  const { user, switchCommunity } = useAuth();
  const [switchingId, setSwitchingId] = useState<number | null>(null);

  const activeCommunityId = user?.communityId ? Number(user.communityId) : 0;

  const {
    data: multiCommData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['my-communities'],
    queryFn: fetchMyCommunities,
    enabled: visible,
    staleTime: 60_000,
  });

  const communities = multiCommData?.communities || [];

  const handleSelectCommunity = async (comm: CommunityRoleContext) => {
    if (comm.communityId === activeCommunityId) {
      onClose();
      return;
    }

    setSwitchingId(comm.communityId);
    try {
      await switchCommunity(comm.communityId, comm.primaryFlatId);

      // Invalidate all tenant-scoped queries
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['auth'] });
      qc.invalidateQueries({ queryKey: ['home-feed'] });
      qc.invalidateQueries({ queryKey: ['home-events'] });
      qc.invalidateQueries({ queryKey: ['community-details'] });
      qc.invalidateQueries({ queryKey: ['my-communities'] });
      qc.invalidateQueries({ queryKey: ['gate'] });
      qc.invalidateQueries({ queryKey: ['helpdesk'] });
      qc.invalidateQueries({ queryKey: ['finance'] });
      qc.invalidateQueries({ queryKey: ['notices'] });
      qc.invalidateQueries({ queryKey: ['facilities'] });

      Alert.alert(
        'Community Switched',
        `Active society switched to "${comm.communityName || 'Community #' + comm.communityId}". Your feed, dues and gate passes have updated.`,
        [{ text: 'Continue', onPress: onClose }]
      );
    } catch (err: any) {
      Alert.alert(
        'Switch Failed',
        err?.response?.data?.message || err?.message || 'Could not switch community context. Please try again.'
      );
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.overlay, { backgroundColor: palette.overlay }]} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: palette.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitles}>
              <Text style={[styles.title, { color: palette.text }]}>Switch Community</Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]}>
                Switch between your properties and societies without logging in again
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: palette.surfaceMuted }]}
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          {/* List or Loader */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={palette.link} />
              <Text style={[styles.loadingText, { color: palette.textMuted }]}>
                Loading your property memberships…
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {communities.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="business-outline" size={36} color={palette.textMuted} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>Single Community Account</Text>
                  <Text style={[styles.emptyDesc, { color: palette.textMuted }]}>
                    You are currently linked to one community. If you own or rent in another society, you can link it below.
                  </Text>
                </View>
              ) : (
                communities.map((comm) => {
                  const isActive = comm.communityId === activeCommunityId;
                  const isSwitching = switchingId === comm.communityId;

                  return (
                    <TouchableOpacity
                      key={comm.communityId}
                      style={[
                        styles.communityCard,
                        {
                          backgroundColor: isActive ? (palette.isDark ? '#1E1B4B' : '#EFF6FF') : palette.surfaceSubtle,
                          borderColor: isActive ? palette.link : palette.borderLight,
                        },
                      ]}
                      onPress={() => !isSwitching && handleSelectCommunity(comm)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.cardHeaderLeft}>
                          <View
                            style={[
                              styles.communityIconBox,
                              { backgroundColor: isActive ? palette.link : palette.surfaceMuted },
                            ]}
                          >
                            <Ionicons
                              name="business"
                              size={18}
                              color={isActive ? '#FFFFFF' : palette.textMuted}
                            />
                          </View>
                          <View style={styles.cardTitleWrap}>
                            <Text style={[styles.communityName, { color: palette.text }]}>
                              {comm.communityName || `Community #${comm.communityId}`}
                            </Text>
                            {comm.flatNumbers && comm.flatNumbers.length > 0 && (
                              <Text style={[styles.unitNumber, { color: palette.textSecondary }]}>
                                {comm.flatNumbers.map((f) => `Unit ${f}`).join(', ')}
                              </Text>
                            )}
                          </View>
                        </View>

                        {isActive ? (
                          <View style={styles.activePill}>
                            <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                            <Text style={styles.activePillText}>CURRENT</Text>
                          </View>
                        ) : isSwitching ? (
                          <ActivityIndicator size="small" color={palette.link} />
                        ) : (
                          <View style={[styles.switchChip, { borderColor: palette.borderLight }]}>
                            <Text style={[styles.switchChipText, { color: palette.link }]}>Switch</Text>
                            <Ionicons name="arrow-forward" size={12} color={palette.link} />
                          </View>
                        )}
                      </View>

                      {/* Role Pills */}
                      {comm.roles && comm.roles.length > 0 && (
                        <View style={styles.rolesRow}>
                          {comm.roles.map((r) => (
                            <View
                              key={r}
                              style={[
                                styles.roleBadge,
                                {
                                  backgroundColor:
                                    r === 'OWNER'
                                      ? '#DCFCE7'
                                      : r === 'TENANT'
                                      ? '#FEF3C7'
                                      : r === 'VENDOR'
                                      ? '#EDE9FE'
                                      : palette.surfaceMuted,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.roleBadgeText,
                                  {
                                    color:
                                      r === 'OWNER'
                                        ? '#15803D'
                                        : r === 'TENANT'
                                        ? '#B45309'
                                        : r === 'VENDOR'
                                        ? '#6D28D9'
                                        : palette.textMuted,
                                  },
                               ]}
                              >
                                {r.replace(/_/g, ' ')}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}

              {/* Link Another Community CTA */}
              <TouchableOpacity
                style={[styles.linkBtn, { borderColor: palette.link, backgroundColor: palette.surface }]}
                onPress={() => {
                  onClose();
                  onOpenJoinCommunity?.();
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={18} color={palette.link} />
                <Text style={[styles.linkBtnText, { color: palette.link }]}>
                  Link Another Flat / Community
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* Done CTA */}
          <TouchableOpacity onPress={onClose} activeOpacity={0.85}>
            <LinearGradient
              colors={palette.primaryGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.doneBtn}
            >
              <Text style={styles.doneBtnText}>Done</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxHeight: '80%',
    ...SHADOWS.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitles: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    lineHeight: 22,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    marginTop: 8,
  },
  list: {
    maxHeight: 340,
  },
  listContent: {
    paddingBottom: 10,
    gap: 10,
  },
  emptyContainer: {
    paddingVertical: 24,
    alignItems: 'center',
    textAlign: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 15,
    marginTop: 10,
  },
  emptyDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 16,
    lineHeight: 18,
  },
  communityCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  communityIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardTitleWrap: {
    flex: 1,
  },
  communityName: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  unitNumber: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginTop: 2,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activePillText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: '#065F46',
  },
  switchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    paddingLeft: 46,
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    marginTop: 4,
  },
  linkBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
  },
  doneBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
});
