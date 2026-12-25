import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Share,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import { cpnService } from '@/services/cpnService';
import type {
  ProfessionalProfileDto,
  CPNPostDto,
  JobPostingDto,
  MentorshipSessionDto,
  AICareerFeedbackDto,
} from '@/types/cpn';

type TabType = 'DIRECTORY' | 'JOBS' | 'MENTORSHIP' | 'AI_COACH' | 'FEED';

export default function CPNScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('DIRECTORY');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Queries ──────────────────────────────────────────────────────────
  const { data: directory = [], isLoading: dirLoading, refetch: refetchDir, isRefetching } = useQuery({
    queryKey: ['cpnDirectory'],
    queryFn: () => cpnService.getDirectory(),
  });

  const { data: feedPosts = [], isLoading: feedLoading, refetch: refetchFeed } = useQuery({
    queryKey: ['cpnFeed'],
    queryFn: cpnService.getFeed,
  });

  const { data: jobs = [], isLoading: jobsLoading, refetch: refetchJobs } = useQuery({
    queryKey: ['cpnJobs'],
    queryFn: cpnService.getJobs,
  });

  const { data: mentors = [], isLoading: mentorsLoading, refetch: refetchMentors } = useQuery({
    queryKey: ['cpnMentors'],
    queryFn: cpnService.getMentors,
  });

  const { data: aiCoach, isLoading: aiLoading, refetch: refetchAI } = useQuery({
    queryKey: ['cpnAICoach'],
    queryFn: cpnService.getAICareerCoach,
  });

  const isLoading = dirLoading || feedLoading || jobsLoading || mentorsLoading || aiLoading;

  const onRefresh = () => {
    refetchDir();
    refetchFeed();
    refetchJobs();
    refetchMentors();
    refetchAI();
  };

  // ── Mutations ────────────────────────────────────────────────────────
  const referralMutation = useMutation({
    mutationFn: (jobId: string) => cpnService.requestReferral(jobId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cpnJobs'] });
      Alert.alert('Referral requested', 'The neighbour who posted this job has been told you would like a referral.');
    },
    onError: (e: any) => Alert.alert('Not sent', e?.message || 'Please try again.'),
  });

  const bookMentorMutation = useMutation({
    mutationFn: ({ mentorId, slot }: { mentorId: string; slot: string }) =>
      cpnService.bookMentorship(mentorId, slot),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cpnMentors'] });
      Alert.alert('Mentorship requested', 'The mentor will confirm a time with you.');
    },
    onError: (e: any) => Alert.alert('Not sent', e?.message || 'Please try again.'),
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => cpnService.toggleLikePost(postId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cpnFeed'] });
    },
    onError: (e: any) => Alert.alert('Not updated', e?.message || 'Please try again.'),
  });

  // Share a post with the society's professional network.
  const [postText, setPostText] = useState('');
  const [postType, setPostType] = useState<'GENERAL' | 'ACHIEVEMENT' | 'HIRING' | 'ARTICLE'>('GENERAL');
  const postMutation = useMutation({
    mutationFn: () => cpnService.createPost({
      type: postType,
      content: postText.trim(),
      hashtags: (postText.match(/#[A-Za-z0-9_]+/g) ?? []).map((t) => t.slice(1)),
    }),
    onSuccess: () => {
      setPostText('');
      setPostType('GENERAL');
      qc.invalidateQueries({ queryKey: ['cpnFeed'] });
    },
    onError: (e: any) => Alert.alert('Not shared', e?.message || 'Please try again.'),
  });
  const deleteMutation = useMutation({
    mutationFn: (postId: string) => cpnService.deletePost(postId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cpnFeed'] }),
    onError: (e: any) => Alert.alert('Not removed', e?.message || 'Please try again.'),
  });

  const filteredDirectory = directory.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.headline.toLowerCase().includes(q) ||
      p.company.toLowerCase().includes(q) ||
      p.skills.some((s) => s.toLowerCase().includes(q))
    );
  });

  const filteredFeed = feedPosts.filter((post) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      post.authorName.toLowerCase().includes(q) ||
      post.authorHeadline.toLowerCase().includes(q) ||
      post.content.toLowerCase().includes(q) ||
      post.hashtags.some((h) => h.toLowerCase().includes(q))
    );
  });

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        {/* ── Hero Network Banner ─────────────────────────────────────── */}
        <View style={styles.heroCard}>
          <View style={styles.heroBadgeRow}>
            <View style={styles.heroPill}>
              <Ionicons name="sparkles" size={12} color="#FDE68A" />
              <Text style={styles.heroPillText}>Mana Professional Network</Text>
            </View>
            <TouchableOpacity
              style={styles.myProfileBtn}
              onPress={() => router.push('/cpn/profile')}
              activeOpacity={0.8}
            >
              <Ionicons name="person-circle-outline" size={16} color="#FFFFFF" />
              <Text style={styles.myProfileBtnText}>My Profile</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.heroTitle}>Hyperlocal Career Growth & Mentorship</Text>

          <View style={styles.heroMetricsGrid}>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>312</Text>
              <Text style={styles.heroMetricLbl}>Connections</Text>
            </View>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>18</Text>
              <Text style={styles.heroMetricLbl}>Active Referrals</Text>
            </View>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>1.4K</Text>
              <Text style={styles.heroMetricLbl}>Profile Views</Text>
            </View>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>920</Text>
              <Text style={styles.heroMetricLbl}>Reputation Pts</Text>
            </View>
          </View>
        </View>

        {/* ── Search Bar ──────────────────────────────────────────────── */}
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search skills (AWS, React, CA, Lawyer), companies..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Navigation Tab Bar ──────────────────────────────────────── */}
        <View style={styles.tabBar}>
          {[
            { key: 'FEED', label: 'Feed', icon: 'newspaper-outline' },
            { key: 'DIRECTORY', label: 'Directory', icon: 'people-outline' },
            { key: 'JOBS', label: 'Jobs', icon: 'briefcase-outline' },
            { key: 'MENTORSHIP', label: 'Mentorship', icon: 'school-outline' },
            { key: 'AI_COACH', label: 'AI Coach', icon: 'sparkles-outline' },
          ].map((t) => {
            const isActive = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                onPress={() => setActiveTab(t.key as TabType)}
                activeOpacity={0.8}
              >
                <Ionicons name={t.icon as any} size={14} color={isActive ? COLORS.primary : COLORS.textMuted} />
                <Text style={[styles.tabBtnText, isActive && styles.tabBtnTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {isLoading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} size="large" />
        ) : (
          <>
            {/* ── TAB 0: FEED ─────────────────────────────────────────── */}
            {activeTab === 'FEED' && (
              <View style={styles.tabContent}>
                <View style={styles.composeCard}>
                  <TextInput
                    style={styles.composeInput}
                    value={postText}
                    onChangeText={setPostText}
                    placeholder="Share news, a job opening or an article with your neighbours (#tags welcome)"
                    placeholderTextColor="#94A3B8"
                    multiline
                    maxLength={2000}
                  />
                  <View style={styles.composeRow}>
                    {(['GENERAL', 'ACHIEVEMENT', 'HIRING', 'ARTICLE'] as const).map((t) => (
                      <TouchableOpacity key={t} onPress={() => setPostType(t)} style={[styles.composeChip, postType === t && styles.composeChipOn]}>
                        <Text style={[styles.composeChipText, postType === t && styles.composeChipTextOn]}>{t.charAt(0) + t.slice(1).toLowerCase()}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={[styles.composeBtn, (!postText.trim() || postMutation.isPending) && { opacity: 0.5 }]}
                      disabled={!postText.trim() || postMutation.isPending}
                      onPress={() => postMutation.mutate()}
                    >
                      <Text style={styles.composeBtnText}>{postMutation.isPending ? 'Posting…' : 'Post'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                {filteredFeed.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons name="newspaper-outline" size={44} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>No Posts Yet</Text>
                    <Text style={styles.emptySub}>Be the first to share career updates or project insights with your community.</Text>
                  </View>
                ) : (
                  filteredFeed.map((post) => (
                  <View key={post.id} style={styles.feedCard}>
                    <View style={styles.feedHeaderRow}>
                      <View style={styles.feedAvatar}>
                        <Text style={styles.feedAvatarText}>
                          {post.authorName
                            .split(' ')
                            .map((n) => n[0])
                            .join('')}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.feedAuthorRow}>
                          <Text style={styles.feedAuthorName}>{post.authorName}</Text>
                          <View
                            style={[
                              styles.postTypeBadge,
                              post.type === 'ACHIEVEMENT' && styles.achievementBadge,
                              post.type === 'HIRING' && styles.hiringPostBadge,
                              post.type === 'ARTICLE' && styles.articleBadge,
                            ]}
                          >
                            <Text
                              style={[
                                styles.postTypeText,
                                post.type === 'ACHIEVEMENT' && styles.achievementBadgeText,
                                post.type === 'HIRING' && styles.hiringBadgePostText,
                                post.type === 'ARTICLE' && styles.articleBadgeText,
                              ]}
                            >
                              {post.type}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.feedAuthorHeadline}>{post.authorHeadline}</Text>
                        <Text style={styles.feedMeta}>
                          📍 {post.authorTower} - {post.authorFlat} · 🕒 {post.timeAgo}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.feedContentText}>{post.content}</Text>

                    {/* Hashtags */}
                    {post.hashtags && post.hashtags.length > 0 && (
                      <View style={styles.hashtagsRow}>
                        {post.hashtags.map((h, idx) => (
                          <View key={idx} style={styles.hashtagChip}>
                            <Text style={styles.hashtagText}>#{h}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Feed Action Bar */}
                    <View style={styles.feedActionBar}>
                      <TouchableOpacity
                        style={styles.feedActionBtn}
                        onPress={() => likeMutation.mutate(post.id)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={post.hasUserLiked ? 'heart' : 'heart-outline'}
                          size={18}
                          color={post.hasUserLiked ? '#EF4444' : COLORS.textMuted}
                        />
                        <Text
                          style={[
                            styles.feedActionLabel,
                            post.hasUserLiked && { color: '#EF4444', fontWeight: '800' },
                          ]}
                        >
                          {post.reactionsCount} Likes
                        </Text>
                      </TouchableOpacity>

                      {(post as any).mine && (
                      <TouchableOpacity
                        style={styles.feedActionBtn}
                        onPress={() => Alert.alert('Remove post', 'Remove this post from the feed?', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Remove', style: 'destructive', onPress: () => deleteMutation.mutate(post.id) },
                        ])}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={17} color={COLORS.textMuted} />
                        <Text style={styles.feedActionLabel}>Remove</Text>
                      </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={styles.feedActionBtn}
                        onPress={() => Share.share({ message: `${post.authorName}: ${post.content}` }).catch(() => undefined)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="share-social-outline" size={17} color={COLORS.textMuted} />
                        <Text style={styles.feedActionLabel}>Share</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )))}
              </View>
            )}

            {/* ── TAB 1: DIRECTORY ────────────────────────────────────── */}
            {activeTab === 'DIRECTORY' && (
              <View style={styles.tabContent}>
                {filteredDirectory.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons name="people-outline" size={44} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>No Members Found</Text>
                    <Text style={styles.emptySub}>No professional profiles matched your search or filters.</Text>
                  </View>
                ) : (
                  filteredDirectory.map((p) => (
                  <View key={p.id} style={styles.profileCard}>
                    <View style={styles.profileTopRow}>
                      <View style={styles.profileAvatar}>
                        <Text style={styles.profileAvatarText}>
                          {p.name.split(' ').map((n) => n[0]).join('')}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.nameRow}>
                          <Text style={styles.profileName}>{p.name}</Text>
                          {p.isVerified && (
                            <Ionicons name="checkmark-circle" size={16} color="#059669" />
                          )}
                        </View>
                        <Text style={styles.profileHeadline}>{p.headline}</Text>
                        <Text style={styles.profileMeta}>
                          🏢 {p.company} · 📍 {p.tower} - {p.flatNumber}
                        </Text>
                      </View>
                    </View>

                    {/* Skills */}
                    <View style={styles.skillsWrap}>
                      {p.skills.map((s, idx) => (
                        <View key={idx} style={styles.skillPill}>
                          <Text style={styles.skillText}>{s}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.profileActionRow}>
                      {p.isAvailableForMentorship && (
                        <View style={styles.mentorBadge}>
                          <Ionicons name="school" size={12} color="#7C3AED" />
                          <Text style={styles.mentorBadgeText}>Open to Mentor</Text>
                        </View>
                      )}
                      {p.isHiringOrReferring && (
                        <View style={styles.hiringBadge}>
                          <Ionicons name="briefcase" size={12} color="#059669" />
                          <Text style={styles.hiringBadgeText}>Referring Candidates</Text>
                        </View>
                      )}
                      <TouchableOpacity
                        style={styles.connectBtn}
                        onPress={() => Alert.alert('Network Connect', `Connection request sent to ${p.name}!`)}
                      >
                        <Text style={styles.connectBtnText}>Connect</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )))}
              </View>
            )}

            {/* ── TAB 2: JOBS & REFERRALS ─────────────────────────────── */}
            {activeTab === 'JOBS' && (
              <View style={styles.tabContent}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionHeading}>Community Job & Referral Board</Text>
                  <Text style={styles.sectionSub}>Get directly referred by flat owners at top tech & finance firms</Text>
                </View>

                {jobs.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons name="briefcase-outline" size={44} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>No Job Openings</Text>
                    <Text style={styles.emptySub}>No active referral postings right now. Check back soon!</Text>
                  </View>
                ) : (
                  jobs.map((job) => (
                  <View key={job.id} style={styles.jobCard}>
                    <View style={styles.jobHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.jobTitle}>{job.title}</Text>
                        <Text style={styles.jobCompany}>🏢 {job.company} · {job.location}</Text>
                      </View>
                      <View style={styles.jobTypeBadge}>
                        <Text style={styles.jobTypeText}>{job.jobType.replace(/_/g, ' ')}</Text>
                      </View>
                    </View>

                    <View style={styles.jobSalaryBox}>
                      <View>
                        <Text style={styles.jobSalaryLbl}>COMPENSATION</Text>
                        <Text style={styles.jobSalaryVal}>{job.salaryRange}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.jobSalaryLbl}>EXPERIENCE</Text>
                        <Text style={styles.jobExpVal}>{job.experienceRequired}</Text>
                      </View>
                    </View>

                    <Text style={styles.jobDesc}>{job.description}</Text>

                    {/* Referrer Banner */}
                    <View style={styles.referrerBanner}>
                      <Ionicons name="person-circle-outline" size={18} color="#059669" />
                      <Text style={styles.referrerText}>
                        Direct Referral by <Text style={{ fontFamily: 'DMSans-Bold', fontWeight: '800' }}>{job.postedByResident}</Text>
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.applyReferralBtn}
                      onPress={() => referralMutation.mutate(job.id)}
                      disabled={referralMutation.isPending}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="paper-plane-outline" size={16} color="#fff" />
                      <Text style={styles.applyReferralBtnText}>Request Neighbor Referral</Text>
                    </TouchableOpacity>
                  </View>
                )))}
              </View>
            )}

            {/* ── TAB 3: MENTORSHIP ───────────────────────────────────── */}
            {activeTab === 'MENTORSHIP' && (
              <View style={styles.tabContent}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionHeading}>1-on-1 Resident Mentorship</Text>
                  <Text style={styles.sectionSub}>Book 30-min coffee chats or mock interviews with neighborhood leaders</Text>
                </View>

                {mentors.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons name="school-outline" size={44} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>No Mentors Available</Text>
                    <Text style={styles.emptySub}>No resident mentors are currently accepting bookings.</Text>
                  </View>
                ) : (
                  mentors.map((m) => (
                  <View key={m.id} style={styles.mentorCard}>
                    <View style={styles.mentorHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.mentorName}>{m.mentorName}</Text>
                        <Text style={styles.mentorHeadline}>{m.mentorHeadline} · {m.mentorCompany}</Text>
                        <Text style={styles.mentorDomain}>🎯 {m.domain}</Text>
                      </View>
                      <View style={styles.ratingBadge}>
                        <Ionicons name="star" size={12} color="#D97706" />
                        <Text style={styles.ratingText}>{m.rating}</Text>
                      </View>
                    </View>

                    {/* Topics */}
                    <View style={styles.topicsBox}>
                      <Text style={styles.topicsHeading}>Topics covered in session:</Text>
                      {m.topics.map((t, idx) => (
                        <Text key={idx} style={styles.topicItem}>• {t}</Text>
                      ))}
                    </View>

                    {/* Available Slots */}
                    <Text style={styles.slotsLabel}>Upcoming Available Slots:</Text>
                    <View style={styles.slotsRow}>
                      {m.availableSlots.map((slot, idx) => (
                        <TouchableOpacity
                          key={idx}
                          style={styles.slotBtn}
                          onPress={() => bookMentorMutation.mutate({ mentorId: m.id, slot })}
                        >
                          <Ionicons name="time-outline" size={14} color={COLORS.primary} />
                          <Text style={styles.slotBtnText}>{slot}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )))}
              </View>
            )}

            {/* ── TAB 4: AI CAREER COACH ──────────────────────────────── */}
            {activeTab === 'AI_COACH' && (
              <View style={styles.tabContent}>
                {aiCoach && (
                  <View style={styles.aiCoachCard}>
                    <View style={styles.aiCoachHeader}>
                      <Ionicons name="sparkles" size={24} color="#7C3AED" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.aiCoachTitle}>AI Career & Resume Diagnostics</Text>
                        <Text style={styles.aiCoachSub}>Tailored community career advice based on local hiring trends</Text>
                      </View>
                    </View>

                    <Text style={styles.aiSummaryText}>{aiCoach.summary}</Text>

                    <View style={styles.coachSection}>
                      <Text style={styles.coachSectionHeading}>🚀 Highlighted Strengths:</Text>
                      {aiCoach.strengths.map((s, idx) => (
                        <View key={idx} style={styles.strengthItem}>
                          <Ionicons name="checkmark-circle" size={14} color="#059669" />
                          <Text style={styles.strengthText}>{s}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.coachSection}>
                      <Text style={styles.coachSectionHeading}>💡 Recommended Action Items:</Text>
                      {aiCoach.recommendedImprovements.map((imp, idx) => (
                        <View key={idx} style={styles.improveItem}>
                          <Ionicons name="bulb-outline" size={14} color="#D97706" />
                          <Text style={styles.improveText}>{imp}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.coachSection}>
                      <Text style={styles.coachSectionHeading}>👥 Suggested Community Mentors:</Text>
                      {aiCoach.suggestedCommunityMentors.map((mentor, idx) => (
                        <View key={idx} style={styles.suggestedMentorItem}>
                          <Ionicons name="person-outline" size={14} color={COLORS.primary} />
                          <Text style={styles.suggestedMentorText}>{mentor}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  composeCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, marginBottom: 12, gap: 8 },
  composeInput: { minHeight: 60, fontSize: 14, color: '#0F172A', textAlignVertical: 'top' },
  composeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  composeChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  composeChipOn: { backgroundColor: '#EEF2FF', borderColor: '#6366F1' },
  composeChipText: { fontSize: 12, color: '#475569' },
  composeChipTextOn: { color: '#4338CA', fontWeight: '700' },
  composeBtn: { marginLeft: 'auto', backgroundColor: '#4F46E5', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 7 },
  composeBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SPACING.md, paddingBottom: 40 },

  // ── Hero Banner ───────────────────────────────────────────────────
  heroCard: {
    backgroundColor: '#312E81',
    padding: 16,
    borderRadius: RADIUS.xl,
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  heroPillText: { fontSize: 10, fontFamily: 'DMSans-Bold', fontWeight: '800', color: '#FDE68A' },
  myProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  myProfileBtnText: {
    fontSize: 11,
    fontFamily: 'DMSans-Bold',
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSubText: { fontSize: 11, color: '#C7D2FE' },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#fff', marginBottom: 12 },
  heroMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 10,
    borderRadius: RADIUS.lg,
  },
  heroMetricItem: { alignItems: 'center' },
  heroMetricVal: { fontSize: 15, fontWeight: '900', color: '#FDE68A' },
  heroMetricLbl: { fontSize: 9, color: '#C7D2FE', marginTop: 2 },

  // ── Search & Tab Bar ──────────────────────────────────────────────
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  tabBtnActive: { backgroundColor: COLORS.primaryLight },
  tabBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  tabBtnTextActive: { color: COLORS.primary, fontWeight: '800' },

  tabContent: { gap: SPACING.md },

  // ── Profile Card ──────────────────────────────────────────────────
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  profileTopRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  profileAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: { fontSize: 16, fontWeight: '900', color: COLORS.primary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  profileName: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  profileHeadline: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  profileMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  skillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  skillPill: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  skillText: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },
  profileActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  mentorBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mentorBadgeText: { fontSize: 10, fontWeight: '800', color: '#7C3AED' },
  hiringBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hiringBadgeText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  connectBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  connectBtnText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },

  // ── Job Card ──────────────────────────────────────────────────────
  sectionTitleRow: { marginBottom: 6 },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  sectionSub: { fontSize: 12, color: COLORS.textMuted },
  jobCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  jobHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  jobTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  jobCompany: { fontSize: 12, color: COLORS.primary, fontWeight: '700', marginTop: 2 },
  jobTypeBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    alignSelf: 'flex-start',
  },
  jobTypeText: { fontSize: 9, fontWeight: '900', color: COLORS.primary },
  jobSalaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceAlt,
    padding: 10,
    borderRadius: RADIUS.md,
    marginBottom: 8,
  },
  jobSalaryLbl: { fontSize: 9, fontWeight: '800', color: COLORS.textMuted },
  jobSalaryVal: { fontSize: 14, fontWeight: '900', color: '#059669' },
  jobExpVal: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  jobDesc: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17, marginBottom: 10 },
  referrerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    padding: 8,
    borderRadius: RADIUS.md,
    marginBottom: 12,
  },
  referrerText: { fontSize: 11, color: '#065F46' },
  applyReferralBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  applyReferralBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },

  // ── Mentor Card ───────────────────────────────────────────────────
  mentorCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  mentorHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  mentorName: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  mentorHeadline: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  mentorDomain: { fontSize: 11, fontWeight: '700', color: COLORS.primary, marginTop: 2 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    alignSelf: 'flex-start',
  },
  ratingText: { fontSize: 11, fontWeight: '800', color: '#B45309' },
  topicsBox: { backgroundColor: COLORS.surfaceAlt, padding: 10, borderRadius: RADIUS.md, marginVertical: 8 },
  topicsHeading: { fontSize: 11, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  topicItem: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 16 },
  slotsLabel: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted, marginTop: 4, marginBottom: 6 },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  slotBtnText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },

  // ── AI Coach Card ─────────────────────────────────────────────────
  aiCoachCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
    ...SHADOWS.md,
  },
  aiCoachHeader: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 12 },
  aiCoachTitle: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  aiCoachSub: { fontSize: 11, color: COLORS.textMuted },
  aiSummaryText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, marginBottom: 14 },
  coachSection: { marginBottom: 12 },
  coachSectionHeading: { fontSize: 12, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  strengthItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  strengthText: { fontSize: 12, color: COLORS.textSecondary, flex: 1 },
  improveItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 4 },
  improveText: { fontSize: 12, color: COLORS.textSecondary, flex: 1, lineHeight: 16 },
  suggestedMentorItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  suggestedMentorText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },

  // ── Feed Post Card ─────────────────────────────────────────────────
  feedCard: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  feedAvatar: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedAvatarText: {
    fontSize: 14,
    fontFamily: 'DMSans-Bold',
    fontWeight: '800',
    color: '#6D28D9',
  },
  feedAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedAuthorName: {
    fontSize: 14,
    fontFamily: 'DMSans-Bold',
    fontWeight: '800',
    color: COLORS.text,
  },
  postTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
  },
  postTypeText: {
    fontSize: 9,
    fontFamily: 'DMSans-Bold',
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  achievementBadge: {
    backgroundColor: '#FEF3C7',
  },
  achievementBadgeText: {
    color: '#B45309',
  },
  hiringPostBadge: {
    backgroundColor: '#ECFDF5',
  },
  hiringBadgePostText: {
    color: '#065F46',
  },
  articleBadge: {
    backgroundColor: '#EEF2FF',
  },
  articleBadgeText: {
    color: '#4338CA',
  },
  feedAuthorHeadline: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  feedMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  feedContentText: {
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 19,
    marginBottom: 12,
  },
  hashtagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  hashtagChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  hashtagText: {
    fontSize: 11,
    fontFamily: 'DMSans-Medium',
    color: COLORS.primary,
    fontWeight: '700',
  },
  feedActionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  feedActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  feedActionLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Medium',
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    fontFamily: 'Outfit-Bold',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    fontFamily: 'DMSans-Regular',
    lineHeight: 18,
  },
});
