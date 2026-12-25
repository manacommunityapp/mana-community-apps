import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import KittyPartyIndexScreen from '../kitty-party/kittyPartyIndex';
import {
  enabledCapabilityCodes,
  isHubAdmin,
  SOCIAL_HUB_CAPABILITY_LABELS,
  socialHubService,
  type SocialHubBootstrap,
  type SocialHubCapability,
  type SocialHubCircle,
  type SocialHubDashboard,
  type SocialHubInvitation,
  type SocialHubJoinRequest,
  type SocialHubMember,
} from '@/services/socialHubService';

const CATEGORIES = [
  { code: 'KITTY_PARTY', label: 'Kitty Party' },
  { code: 'BOOK_CLUB', label: 'Book Club' },
  { code: 'FITNESS_SPORTS', label: 'Fitness & Sports' },
  { code: 'LADIES_CLUB', label: 'Ladies Club' },
  { code: 'SENIOR_CITIZENS', label: 'Senior Citizens' },
  { code: 'GENERAL_SOCIAL', label: 'General Social' },
];

const PRIVACY_OPTIONS: Array<{ value: 'PRIVATE' | 'COMMUNITY_PUBLIC' | 'INVITE_ONLY'; label: string }> = [
  { value: 'PRIVATE', label: 'Private' },
  { value: 'COMMUNITY_PUBLIC', label: 'Community public' },
  { value: 'INVITE_ONLY', label: 'Invite only' },
];

function categoryLabel(code?: string | null): string {
  return CATEGORIES.find((option) => option.code === code)?.label
    ?? (code ? code.replace(/_/g, ' ').toLowerCase() : 'Social circle');
}

function initials(name: string): string {
  return (name || 'Circle')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function CircleCard({
  circle,
  canWrite,
  onOpen,
  onManage,
  onJoin,
  onLeave,
}: {
  circle: SocialHubCircle;
  canWrite: boolean;
  onOpen: () => void;
  onManage: () => void;
  onJoin: () => void;
  onLeave: () => void;
}) {
  const capabilities = enabledCapabilityCodes(circle);
  const member = Boolean(circle.isMember || circle.currentUserRole);
  const admin = isHubAdmin(circle);
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(circle.name)}</Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.circleName} numberOfLines={1}>{circle.name}</Text>
            {circle.currentUserRole ? (
              <View style={[styles.roleBadge, admin && styles.roleBadgeAdmin]}>
                <Text style={[styles.roleText, admin && styles.roleTextAdmin]}>{circle.currentUserRole}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.meta}>
            {categoryLabel(circle.categoryCode)} · {circle.legacySourceSystem === 'KITTY_CIRCLE' ? 'Kitty' : 'Social'} · {circle.currentMembersCount ?? 0}{circle.maxMembers ? `/${circle.maxMembers}` : ''} members
          </Text>
          {circle.description ? <Text style={styles.description} numberOfLines={2}>{circle.description}</Text> : null}
        </View>
      </View>

      <View style={styles.chipRow}>
        {capabilities.map((code) => (
          <View key={code} style={styles.capabilityChip}>
            <Text style={styles.capabilityChipText}>{SOCIAL_HUB_CAPABILITY_LABELS[code] ?? code}</Text>
          </View>
        ))}
      </View>

      <View style={styles.cardActions}>
        {admin ? (
          <TouchableOpacity style={styles.secondaryButton} onPress={onManage}>
            <Ionicons name="settings-outline" size={14} color="#475569" />
            <Text style={styles.secondaryButtonText}>Manage</Text>
          </TouchableOpacity>
        ) : null}
        {member ? (
          <TouchableOpacity style={styles.ghostButton} onPress={onLeave}>
            <Ionicons name="log-out-outline" size={14} color="#DC2626" />
            <Text style={styles.ghostButtonText}>Leave</Text>
          </TouchableOpacity>
        ) : canWrite ? (
          <TouchableOpacity style={styles.joinButton} onPress={onJoin}>
            <Ionicons name="person-add-outline" size={14} color="#FFFFFF" />
            <Text style={styles.joinButtonText}>Join</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={styles.openButton} onPress={onOpen}>
          <Text style={styles.openButtonText}>Open</Text>
          <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const PRESETS = [
  {
    id: 'KITTY',
    label: 'Kitty Circle',
    categoryCode: 'KITTY_PARTY',
    privacyType: 'PRIVATE' as const,
    maxMembers: '16',
    capabilities: ['MEMBERSHIP', 'CHAT', 'FEED_POLLS', 'EVENTS', 'EXPENSES', 'KITTY_LEDGER', 'GAMES', 'VENDORS'],
  },
  {
    id: 'SOCIAL',
    label: 'Interest Club',
    categoryCode: 'BOOK_CLUB',
    privacyType: 'COMMUNITY_PUBLIC' as const,
    maxMembers: '50',
    capabilities: ['MEMBERSHIP', 'CHAT', 'FEED_POLLS', 'EVENTS', 'EXPENSES'],
  },
  {
    id: 'WOMEN_NETWORK',
    label: 'Women Network',
    categoryCode: 'LADIES_CLUB',
    privacyType: 'COMMUNITY_PUBLIC' as const,
    maxMembers: '100',
    capabilities: ['MEMBERSHIP', 'CHAT', 'FEED_POLLS', 'EVENTS', 'VENDORS', 'ANALYTICS'],
  },
];

const TOGGLE_CAPABILITIES = ['CHAT', 'FEED_POLLS', 'EVENTS', 'EXPENSES', 'KITTY_LEDGER', 'GAMES', 'VENDORS', 'ANALYTICS'];

function CreateCircleModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [presetId, setPresetId] = useState('KITTY');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryCode, setCategoryCode] = useState('KITTY_PARTY');
  const [privacyType, setPrivacyType] = useState<'PRIVATE' | 'COMMUNITY_PUBLIC' | 'INVITE_ONLY'>('PRIVATE');
  const [maxMembers, setMaxMembers] = useState('16');
  const [selectedCaps, setSelectedCaps] = useState<string[]>(PRESETS[0].capabilities);
  const [complianceAccepted, setComplianceAccepted] = useState(true);
  const [saving, setSaving] = useState(false);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setPresetId(p.id);
    setCategoryCode(p.categoryCode);
    setPrivacyType(p.privacyType);
    setMaxMembers(p.maxMembers);
    setSelectedCaps(p.capabilities);
  };

  const toggleCap = (code: string) => {
    setSelectedCaps((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const submit = async () => {
    if (!name.trim()) return;
    if (selectedCaps.includes('KITTY_LEDGER') && !complianceAccepted) {
      Alert.alert('Compliance required', 'Acknowledge record-only kitty tracking (no fund custody) to enable Kitty Ledger.');
      return;
    }
    setSaving(true);
    try {
      await socialHubService.createCircle({
        name: name.trim(),
        description: description.trim() || undefined,
        categoryCode,
        privacyType,
        maxMembers: Number(maxMembers) || undefined,
        enabledCapabilities: Array.from(new Set(['MEMBERSHIP', ...selectedCaps])),
      });
      setName('');
      setDescription('');
      onCreated();
    } catch (error) {
      Alert.alert('Could not create circle', 'Check that the Social Hub write flag is enabled for your community.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create a circle</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.fieldLabel}>Circle Type Preset</Text>
            <View style={styles.optionRow}>
              {PRESETS.map((p) => (
                <TouchableOpacity key={p.id} style={[styles.optionChip, presetId === p.id && styles.optionChipActive]} onPress={() => applyPreset(p)}>
                  <Text style={[styles.optionText, presetId === p.id && styles.optionTextActive]}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput value={name} onChangeText={setName} placeholder="Circle name" style={styles.input} placeholderTextColor="#94A3B8" />
            <TextInput value={description} onChangeText={setDescription} placeholder="What is this circle about?" style={[styles.input, styles.textArea]} multiline placeholderTextColor="#94A3B8" />
            <Text style={styles.fieldLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
              {CATEGORIES.map((option) => (
                <TouchableOpacity key={option.code} style={[styles.optionChip, categoryCode === option.code && styles.optionChipActive]} onPress={() => setCategoryCode(option.code)}>
                  <Text style={[styles.optionText, categoryCode === option.code && styles.optionTextActive]}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.fieldLabel}>Privacy</Text>
            <View style={styles.optionRow}>
              {PRIVACY_OPTIONS.map((option) => (
                <TouchableOpacity key={option.value} style={[styles.optionChip, privacyType === option.value && styles.optionChipActive]} onPress={() => setPrivacyType(option.value)}>
                  <Text style={[styles.optionText, privacyType === option.value && styles.optionTextActive]}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.fieldLabel}>Enable Modules</Text>
            <View style={styles.optionRow}>
              {TOGGLE_CAPABILITIES.map((code) => {
                const active = selectedCaps.includes(code);
                return (
                  <TouchableOpacity key={code} style={[styles.optionChip, active && styles.optionChipActive]} onPress={() => toggleCap(code)}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{SOCIAL_HUB_CAPABILITY_LABELS[code] ?? code}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {selectedCaps.includes('KITTY_LEDGER') ? (
              <View style={styles.manageRow}>
                <Text style={[styles.meta, { flex: 1, marginRight: 8 }]}>
                  Record-Only Kitty Ledger (direct member-to-member UPI, zero platform custody)
                </Text>
                <Switch
                  value={complianceAccepted}
                  onValueChange={setComplianceAccepted}
                  trackColor={{ false: '#CBD5E1', true: '#A5B4FC' }}
                  thumbColor={complianceAccepted ? '#4F46E5' : '#F8FAFC'}
                />
              </View>
            ) : null}
            <Text style={styles.fieldLabel}>Maximum members</Text>
            <TextInput value={maxMembers} onChangeText={setMaxMembers} keyboardType="number-pad" style={styles.input} />
          </ScrollView>
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}><Text style={styles.cancelButtonText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.primaryButton, (!name.trim() || saving) && styles.buttonDisabled]} onPress={submit} disabled={!name.trim() || saving}>
              {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
              <Text style={styles.primaryButtonText}>Create</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ManageCircleModal({
  circle,
  bootstrap,
  onClose,
  onChanged,
}: {
  circle: SocialHubCircle | null;
  bootstrap: SocialHubBootstrap;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [members, setMembers] = useState<SocialHubMember[]>([]);
  const [requests, setRequests] = useState<SocialHubJoinRequest[]>([]);
  const [capabilities, setCapabilities] = useState<SocialHubCapability[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  useEffect(() => {
    if (!circle) return;
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([
      socialHubService.getMembers(circle.id),
      socialHubService.getJoinRequests(circle.id),
      socialHubService.getCapabilities(circle.id),
    ]).then(([memberResult, requestResult, capabilityResult]) => {
      if (cancelled) return;
      if (memberResult.status === 'fulfilled') setMembers(memberResult.value);
      if (requestResult.status === 'fulfilled') setRequests(requestResult.value.filter((request) => request.status === 'PENDING'));
      if (capabilityResult.status === 'fulfilled') setCapabilities(capabilityResult.value);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [circle]);

  if (!circle) return null;
  const writable = new Set(bootstrap.writableCapabilities);

  const toggle = async (code: string, enabled: boolean) => {
    setSavingCode(code);
    try {
      const updated = await socialHubService.updateCapabilities(circle.id, { [code]: enabled });
      setCapabilities(updated);
      onChanged();
    } catch (error) {
      Alert.alert('Could not update capability', 'Check the rollout write allowlist.');
    } finally {
      setSavingCode(null);
    }
  };

  const review = async (requestId: number, approve: boolean) => {
    try {
      if (approve) await socialHubService.approveJoinRequest(circle.id, requestId);
      else await socialHubService.rejectJoinRequest(circle.id, requestId);
      setRequests((prev) => prev.filter((request) => request.id !== requestId));
      onChanged();
    } catch (error) {
      Alert.alert('Could not review request', 'Please try again.');
    }
  };

  return (
    <Modal visible={Boolean(circle)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modalCard, styles.manageCard]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{circle.name}</Text>
              <Text style={styles.meta}>{categoryLabel(circle.categoryCode)}</Text>
            </View>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator style={{ marginVertical: 32 }} color="#4F46E5" />
          ) : (
            <ScrollView style={{ maxHeight: 460 }}>
              <Text style={styles.sectionTitle}>Capabilities</Text>
              {capabilities.map((capability) => {
                const code = capability.capabilityCode;
                const canEdit = writable.has(code) && code !== 'MEMBERSHIP';
                return (
                  <View key={code} style={styles.manageRow}>
                    <Text style={styles.manageRowText}>{SOCIAL_HUB_CAPABILITY_LABELS[code] ?? code}</Text>
                    <Switch
                      value={Boolean(capability.enabled)}
                      disabled={!canEdit || savingCode === code}
                      onValueChange={(value) => void toggle(code, value)}
                      trackColor={{ false: '#CBD5E1', true: '#A5B4FC' }}
                      thumbColor={capability.enabled ? '#4F46E5' : '#F8FAFC'}
                    />
                  </View>
                );
              })}
              {requests.length > 0 ? (
                <>
                  <Text style={styles.sectionTitle}>Pending join requests</Text>
                  {requests.map((request) => (
                    <View key={request.id} style={styles.requestRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.manageRowText}>{request.fullName || `User #${request.userId}`}</Text>
                        {request.message ? <Text style={styles.meta}>{request.message}</Text> : null}
                      </View>
                      <TouchableOpacity style={styles.approveButton} onPress={() => void review(request.id, true)}><Text style={styles.approveText}>Approve</Text></TouchableOpacity>
                      <TouchableOpacity style={styles.rejectButton} onPress={() => void review(request.id, false)}><Text style={styles.rejectText}>Reject</Text></TouchableOpacity>
                    </View>
                  ))}
                </>
              ) : null}
              <Text style={styles.sectionTitle}>Members ({members.length})</Text>
              {members.map((member) => (
                <View key={member.memberId} style={styles.manageRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.manageRowText}>{member.fullName || `User #${member.userId}`}</Text>
                    <Text style={styles.meta}>{member.roleCode} · {member.status}{member.isExternal ? ' · external' : ''}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default function SocialHubScreen() {
  const router = useRouter();
  const [bootstrapping, setBootstrapping] = useState(true);
  const [bootstrap, setBootstrap] = useState<SocialHubBootstrap | null>(null);
  const [dashboard, setDashboard] = useState<SocialHubDashboard | null>(null);
  const [myCircles, setMyCircles] = useState<SocialHubCircle[]>([]);
  const [discoverCircles, setDiscoverCircles] = useState<SocialHubCircle[]>([]);
  const [invitations, setInvitations] = useState<SocialHubInvitation[]>([]);
  const [tab, setTab] = useState<'my' | 'discover' | 'invitations'>('my');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [managedCircle, setManagedCircle] = useState<SocialHubCircle | null>(null);
  const [inviteToken, setInviteToken] = useState('');
  const [accepting, setAccepting] = useState(false);

  const loadHub = useCallback(async () => {
    setLoading(true);
    const [dashboardResult, myResult, discoverResult, inviteResult] = await Promise.allSettled([
      socialHubService.getDashboard(),
      socialHubService.getMyCircles(),
      socialHubService.discoverCircles({ page: 0, size: 50 }),
      socialHubService.listMyInvitations(),
    ]);
    if (dashboardResult.status === 'fulfilled') setDashboard(dashboardResult.value);
    if (myResult.status === 'fulfilled') setMyCircles(myResult.value.content);
    if (discoverResult.status === 'fulfilled') setDiscoverCircles(discoverResult.value.content);
    if (inviteResult.status === 'fulfilled') setInvitations(inviteResult.value);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    socialHubService.getBootstrap()
      .then((result) => {
        if (cancelled) return;
        setBootstrap(result);
      })
      .catch(() => {
        if (!cancelled) setBootstrap(null);
      })
      .finally(() => {
        if (!cancelled) setBootstrapping(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (bootstrap?.enabled && bootstrap.readEnabled) {
      void loadHub();
    }
  }, [bootstrap, loadHub]);

  const myIds = useMemo(() => new Set(myCircles.map((circle) => circle.id)), [myCircles]);
  const discoverable = useMemo(() => {
    const term = search.trim().toLowerCase();
    return discoverCircles.filter((circle) => {
      if (myIds.has(circle.id)) return false;
      if (!term) return true;
      return `${circle.name} ${circle.description ?? ''} ${circle.categoryCode ?? ''}`.toLowerCase().includes(term);
    });
  }, [discoverCircles, myIds, search]);

  const openCircle = (circle: SocialHubCircle) => {
    router.push(`/social-hub/circles/${circle.id}` as any);
  };

  const joinCircle = async (circle: SocialHubCircle) => {
    try {
      await socialHubService.requestToJoin(circle.id);
      Alert.alert('Request sent', `Your request to join ${circle.name} was sent.`);
      await loadHub();
    } catch (error) {
      Alert.alert('Could not join circle', 'Please try again.');
    }
  };

  const leaveCircle = (circle: SocialHubCircle) => {
    Alert.alert('Leave circle', `Leave ${circle.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await socialHubService.leaveCircle(circle.id);
            await loadHub();
          } catch (error) {
            Alert.alert('Could not leave circle', 'Owners must transfer ownership first.');
          }
        },
      },
    ]);
  };

  const acceptInvite = async () => {
    if (!inviteToken.trim()) return;
    setAccepting(true);
    try {
      await socialHubService.acceptInvitation(inviteToken.trim());
      setInviteToken('');
      Alert.alert('Joined', 'Invitation accepted.');
      await loadHub();
    } catch (error) {
      Alert.alert('Invalid invitation', 'This invite token is invalid or expired.');
    } finally {
      setAccepting(false);
    }
  };

  if (bootstrapping) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  // Default-off rollout: preserve the existing kitty & social experience.
  if (!bootstrap || !bootstrap.enabled || !bootstrap.readEnabled) {
    return <KittyPartyIndexScreen />;
  }

  const canWrite = Boolean(bootstrap.writeEnabled);
  const circles = tab === 'my' ? myCircles : discoverable;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadHub(); }} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.tagline}>SOCIAL HUB</Text>
            <Text style={styles.title}>One home for every circle</Text>
            <Text style={styles.subtitle}>Social groups, kitty parties and shared tools in one place.</Text>
          </View>
          {canWrite ? (
            <TouchableOpacity style={styles.addButton} onPress={() => setShowCreate(true)}>
              <Ionicons name="add" size={18} color="#4F46E5" />
              <Text style={styles.addButtonText}>New</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}><Text style={styles.statValue}>{dashboard?.totalMyCircles ?? myCircles.length}</Text><Text style={styles.statLabel}>My circles</Text></View>
          <View style={styles.statCard}><Text style={styles.statValue}>{dashboard?.discoverableCircles ?? discoverCircles.length}</Text><Text style={styles.statLabel}>Discover</Text></View>
          <View style={styles.statCard}><Text style={styles.statValue}>{dashboard?.pendingInvitations ?? invitations.length}</Text><Text style={styles.statLabel}>Invites</Text></View>
          <View style={styles.statCard}><Text style={styles.statValue}>{dashboard?.activeKittyCycles ?? 0}</Text><Text style={styles.statLabel}>Kitty cycles</Text></View>
        </View>

        <View style={styles.tabs}>
          {([['my', 'My circles'], ['discover', 'Discover'], ['invitations', `Invites${invitations.length ? ` (${invitations.length})` : ''}`]] as const).map(([key, label]) => (
            <TouchableOpacity key={key} style={[styles.tab, tab === key && styles.tabActive]} onPress={() => setTab(key)}>
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'invitations' ? (
          <View>
            {invitations.map((invitation) => (
              <View key={invitation.id} style={styles.card}>
                <Text style={styles.circleName}>{invitation.circleName || `Circle #${invitation.circleId}`}</Text>
                <Text style={styles.meta}>Status: {invitation.status} · expires {invitation.expiresAt ? new Date(invitation.expiresAt).toLocaleDateString('en-IN') : 'soon'}</Text>
              </View>
            ))}
            {invitations.length === 0 ? <Text style={styles.emptyText}>No pending invitations.</Text> : null}
            <View style={[styles.card, { marginTop: 12 }]}>
              <Text style={styles.sectionTitle}>Have an invite code?</Text>
              <TextInput value={inviteToken} onChangeText={setInviteToken} placeholder="Paste invite token" placeholderTextColor="#94A3B8" style={styles.input} />
              <TouchableOpacity style={[styles.primaryButton, (!canWrite || !inviteToken.trim() || accepting) && styles.buttonDisabled]} onPress={() => void acceptInvite()} disabled={!canWrite || !inviteToken.trim() || accepting}>
                {accepting ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
                <Text style={styles.primaryButtonText}>Accept invitation</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            {tab === 'discover' ? (
              <TextInput value={search} onChangeText={setSearch} placeholder="Search circles" placeholderTextColor="#94A3B8" style={[styles.input, { marginBottom: 12 }]} />
            ) : null}
            {loading && circles.length === 0 ? <ActivityIndicator style={{ marginTop: 32 }} color="#4F46E5" /> : null}
            {!loading && circles.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="people-outline" size={36} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>{tab === 'my' ? 'No circles yet' : 'No circles found'}</Text>
                <Text style={styles.emptyText}>{tab === 'my' ? 'Create a circle or discover one in your community.' : 'Try another search.'}</Text>
              </View>
            ) : null}
            {circles.map((circle) => (
              <CircleCard
                key={circle.id}
                circle={circle}
                canWrite={canWrite}
                onOpen={() => openCircle(circle)}
                onManage={() => setManagedCircle(circle)}
                onJoin={() => void joinCircle(circle)}
                onLeave={() => leaveCircle(circle)}
              />
            ))}
          </>
        )}
      </ScrollView>

      <CreateCircleModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => { setShowCreate(false); void loadHub(); }}
      />
      <ManageCircleModal
        circle={managedCircle}
        bootstrap={bootstrap}
        onClose={() => setManagedCircle(null)}
        onChanged={() => void loadHub()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: '#4F46E5', borderRadius: 24, padding: 20 },
  tagline: { color: '#C7D2FE', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 4 },
  subtitle: { color: '#E0E7FF', fontSize: 12, marginTop: 4, lineHeight: 17 },
  addButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  addButtonText: { color: '#4F46E5', fontWeight: '700', fontSize: 13 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  statValue: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  statLabel: { fontSize: 10, color: '#64748B', marginTop: 2 },
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 4, marginTop: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: '#0F172A' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#FFFFFF' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#6366F1', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  cardBody: { flex: 1 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circleName: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A' },
  roleBadge: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  roleBadgeAdmin: { backgroundColor: '#FEF3C7' },
  roleText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  roleTextAdmin: { color: '#B45309' },
  meta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  description: { fontSize: 12, color: '#475569', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  capabilityChip: { backgroundColor: '#EEF2FF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  capabilityChipText: { color: '#4338CA', fontSize: 10, fontWeight: '600' },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 10, paddingVertical: 6 },
  secondaryButtonText: { color: '#475569', fontSize: 11, fontWeight: '600' },
  ghostButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6 },
  ghostButtonText: { color: '#DC2626', fontSize: 11, fontWeight: '600' },
  joinButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#4F46E5', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  joinButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  openButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#0F172A', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  openButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  emptyBox: { alignItems: 'center', paddingVertical: 40, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', borderStyle: 'dashed' },
  emptyTitle: { fontWeight: '700', color: '#1E293B', marginTop: 8 },
  emptyText: { fontSize: 12, color: '#64748B', marginTop: 4, textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  manageCard: { minHeight: 320 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0F172A', backgroundColor: '#FFFFFF', marginBottom: 10 },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 6 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  optionChip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  optionChipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  optionText: { fontSize: 11, color: '#475569', fontWeight: '600' },
  optionTextActive: { color: '#FFFFFF' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  cancelButton: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9' },
  cancelButtonText: { color: '#475569', fontWeight: '700', fontSize: 13 },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#4F46E5', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  buttonDisabled: { opacity: 0.5 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#1E293B', marginTop: 12, marginBottom: 8 },
  manageRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  manageRowText: { fontSize: 13, color: '#1E293B', fontWeight: '600' },
  requestRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  approveButton: { backgroundColor: '#059669', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  approveText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  rejectButton: { backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  rejectText: { color: '#475569', fontSize: 11, fontWeight: '700' },
});
