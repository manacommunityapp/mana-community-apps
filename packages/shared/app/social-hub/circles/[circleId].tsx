import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  isHubAdmin,
  SOCIAL_HUB_CAPABILITY_LABELS,
  socialHubService,
  type SocialHubBootstrap,
  type SocialHubCapability,
  type SocialHubCircle,
  type SocialHubJoinRequest,
  type SocialHubMember,
} from '@/services/socialHubService';
import {
  socialGroupService,
  type GroupEvent,
  type GroupExpense,
  type GroupMessage,
} from '@/services/socialGroupService';
import { kittyPartyService } from '@/services/kittyPartyService';
import { websocketManager } from '@/services/websocketManager';
import type { KittyPartyCycle, KittyPartyEvent } from '@/types/kittyPartyTypes';

type TabKey = 'overview' | 'chat' | 'events' | 'expenses' | 'kitty' | 'play' | 'members';

export default function SocialHubCircleWorkspaceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ circleId?: string; tab?: string }>();
  const circleId = Number(params.circleId || 0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bootstrap, setBootstrap] = useState<SocialHubBootstrap | null>(null);
  const [circle, setCircle] = useState<SocialHubCircle | null>(null);
  const [capabilities, setCapabilities] = useState<SocialHubCapability[]>([]);
  const [members, setMembers] = useState<SocialHubMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<SocialHubJoinRequest[]>([]);

  const [activeCycle, setActiveCycle] = useState<KittyPartyCycle | null>(null);
  const [kittyEvents, setKittyEvents] = useState<KittyPartyEvent[]>([]);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [events, setEvents] = useState<GroupEvent[]>([]);
  const [expenses, setExpenses] = useState<GroupExpense[]>([]);

  const [tab, setTab] = useState<TabKey>((params.tab as TabKey) || 'overview');
  const [msgText, setMsgText] = useState('');
  const [sending, setSending] = useState(false);
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [savingCap, setSavingCap] = useState<string | null>(null);
  const [hostOrderUserIds, setHostOrderUserIds] = useState<number[]>([]);
  const [hostCadence, setHostCadence] = useState<'WEEKLY' | 'MONTHLY' | 'QUARTERLY'>('MONTHLY');

  const load = useCallback(async () => {
    if (!circleId) {
      setLoading(false);
      return;
    }
    try {
      const [bootRes, circleRes] = await Promise.allSettled([
        socialHubService.getBootstrap(),
        socialHubService.getCircle(circleId),
      ]);
      const boot = bootRes.status === 'fulfilled' ? bootRes.value : null;
      if (boot) setBootstrap(boot);
      if (circleRes.status !== 'fulfilled') {
        setCircle(null);
        return;
      }

      let current = circleRes.value;
      const memberFlag = Boolean(current.isMember || current.currentUserRole);
      if (
        memberFlag &&
        boot?.writeEnabled &&
        (!current.legacyKittyCircleId || !current.legacySocialGroupId)
      ) {
        try {
          current = await socialHubService.provisionModules(circleId);
        } catch {
          // Non-fatal fallback
        }
      }

      setCircle(current);
      setCapabilities(current.capabilities ?? []);

      const adminFlag = isHubAdmin(current);
      const [capsRes, memRes, reqRes] = await Promise.allSettled([
        socialHubService.getCapabilities(circleId),
        memberFlag ? socialHubService.getMembers(circleId) : Promise.resolve([]),
        adminFlag ? socialHubService.getJoinRequests(circleId) : Promise.resolve([]),
      ]);
      const resolvedCaps = capsRes.status === 'fulfilled' ? capsRes.value : current.capabilities ?? [];
      setCapabilities(resolvedCaps);
      const eventsCfg = resolvedCaps.find((c) => c.capabilityCode === 'EVENTS')?.config as
        | { hostSchedule?: { cadence?: string; hostOrderUserIds?: number[] } }
        | undefined;
      if (eventsCfg?.hostSchedule) {
        const cad = eventsCfg.hostSchedule.cadence?.toUpperCase();
        if (cad === 'WEEKLY' || cad === 'MONTHLY' || cad === 'QUARTERLY') setHostCadence(cad);
        if (Array.isArray(eventsCfg.hostSchedule.hostOrderUserIds)) {
          setHostOrderUserIds(eventsCfg.hostSchedule.hostOrderUserIds);
        }
      }
      if (memRes.status === 'fulfilled') setMembers(memRes.value);
      if (reqRes.status === 'fulfilled') {
        setJoinRequests(reqRes.value.filter((r) => r.status === 'PENDING'));
      }

      const kittyId =
        current.legacyKittyCircleId ??
        (current.legacySourceSystem === 'KITTY_CIRCLE' ? current.legacySourceId ?? null : null);
      const groupId =
        current.legacySocialGroupId ??
        (current.legacySourceSystem === 'SOCIAL_GROUP' ? current.legacySourceId ?? null : null);

      await Promise.allSettled([
        kittyId ? kittyPartyService.getCircleActiveCycle(kittyId).then(setActiveCycle).catch(() => {}) : Promise.resolve(),
        kittyId ? kittyPartyService.getUpcomingEvents(kittyId).then((ev) => setKittyEvents(ev ?? [])).catch(() => {}) : Promise.resolve(),
        groupId ? socialGroupService.getMessages(groupId, 0).then(setMessages).catch(() => {}) : Promise.resolve(),
        groupId ? socialGroupService.getEvents(groupId).then(setEvents).catch(() => {}) : Promise.resolve(),
        groupId ? socialGroupService.getExpenses(groupId).then(setExpenses).catch(() => {}) : Promise.resolve(),
      ]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [circleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const legacyKittyId =
    circle?.legacyKittyCircleId ??
    (circle?.legacySourceSystem === 'KITTY_CIRCLE' ? circle?.legacySourceId ?? null : null);
  const legacyGroupId =
    circle?.legacySocialGroupId ??
    (circle?.legacySourceSystem === 'SOCIAL_GROUP' ? circle?.legacySourceId ?? null : null);

  useEffect(() => {
    if (!legacyGroupId) return;
    return websocketManager.subscribe(`/topic/groups/${legacyGroupId}/messages`, (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const incoming = raw as GroupMessage;
      setMessages((prev) => {
        if (incoming.id && prev.some((m) => m.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
    });
  }, [legacyGroupId]);

  const orderedHostMembers = useMemo(() => {
    if (hostOrderUserIds.length === 0) return members;
    const byId = new Map(members.map((m) => [m.userId, m]));
    const ordered: SocialHubMember[] = [];
    for (const uid of hostOrderUserIds) {
      const m = byId.get(uid);
      if (m) ordered.push(m);
    }
    for (const m of members) {
      if (!hostOrderUserIds.includes(m.userId)) ordered.push(m);
    }
    return ordered;
  }, [members, hostOrderUserIds]);

  const enabledCaps = useMemo(() => {
    const list = capabilities.length > 0 ? capabilities : circle?.capabilities ?? [];
    return new Set(list.filter((c) => c.enabled).map((c) => c.capabilityCode));
  }, [capabilities, circle?.capabilities]);

  const tabs: Array<{ key: TabKey; label: string }> = useMemo(() => {
    const items: Array<{ key: TabKey; label: string }> = [{ key: 'overview', label: 'Overview' }];
    if (enabledCaps.has('CHAT') || enabledCaps.has('FEED_POLLS')) items.push({ key: 'chat', label: 'Chat' });
    if (enabledCaps.has('EVENTS')) items.push({ key: 'events', label: 'Gatherings' });
    if (enabledCaps.has('EXPENSES')) items.push({ key: 'expenses', label: 'Expenses' });
    if (enabledCaps.has('KITTY_LEDGER')) items.push({ key: 'kitty', label: 'Kitty Ledger' });
    if (enabledCaps.has('GAMES')) items.push({ key: 'play', label: 'Tambola' });
    items.push({ key: 'members', label: 'Members' });
    return items;
  }, [enabledCaps]);

  const handleSendMessage = async () => {
    if (!legacyGroupId || !msgText.trim()) return;
    setSending(true);
    try {
      const sent = await socialGroupService.sendMessage(legacyGroupId, msgText.trim());
      setMessages((prev) => [sent, ...prev]);
      setMsgText('');
    } catch {
      Alert.alert('Could not send message', 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleRsvp = async (eventId: number, status: 'GOING' | 'MAYBE' | 'NOT_GOING') => {
    if (!legacyGroupId) return;
    try {
      await socialGroupService.rsvp(legacyGroupId, eventId, status);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? { ...e, rsvpStatus: status } : e)));
    } catch {
      Alert.alert('Could not update RSVP', 'Please try again.');
    }
  };

  const handleAddExpense = async () => {
    if (!legacyGroupId || !expDesc.trim() || !expAmt) return;
    try {
      const created = await socialGroupService.addExpense(legacyGroupId, expDesc.trim(), Number(expAmt));
      setExpenses((prev) => [created, ...prev]);
      setExpDesc('');
      setExpAmt('');
    } catch {
      Alert.alert('Could not add expense', 'Please check amount and try again.');
    }
  };

  const performToggle = async (code: string, enabled: boolean) => {
    if (!circle) return;
    setSavingCap(code);
    try {
      const updated = await socialHubService.updateCapabilities(circle.id, { [code]: enabled });
      setCapabilities(updated);
      await load();
    } catch {
      Alert.alert('Update failed', 'Could not update capability.');
    } finally {
      setSavingCap(null);
    }
  };

  const handleToggleCapability = (code: string, enabled: boolean) => {
    if (code === 'KITTY_LEDGER' && enabled) {
      Alert.alert(
        'Enable Record-Only Kitty Ledger',
        'Mana tracks contribution statuses and member UPI receipts only (Chit Funds Act 1982 compliance). Payouts happen directly between members with no platform fund custody.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Enable Ledger', onPress: () => void performToggle(code, true) },
        ],
      );
      return;
    }
    void performToggle(code, enabled);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  if (!circle) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Circle not found</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace('/social-hub' as any)}>
          <Text style={styles.primaryBtnText}>Back to Social Hub</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const admin = isHubAdmin(circle);
  const writable = new Set(bootstrap?.writableCapabilities ?? []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Back Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={16} color="#4F46E5" />
          <Text style={styles.backText}>Back to Social Hub</Text>
        </TouchableOpacity>
        {circle.currentUserRole ? (
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>{circle.currentUserRole}</Text>
          </View>
        ) : null}
      </View>

      {/* Circle Compact Hero */}
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>{circle.name}</Text>
        <Text style={styles.heroSubtitle} numberOfLines={2}>
          {circle.description || `${circle.categoryCode?.replace(/_/g, ' ') || 'Social Circle'} · ${circle.currentMembersCount ?? members.length} members`}
        </Text>
      </View>

      {/* Horizontal Capability Tabs */}
      <View style={styles.tabsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {tabs.map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setTab(item.key)}
              >
                <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        {tab === 'overview' && (
          <View style={styles.sectionStack}>
            {activeCycle ? (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>ACTIVE KITTY CYCLE · PERIOD #{activeCycle.currentPeriod}</Text>
                <Text style={styles.cardTitle}>{activeCycle.cycleName}</Text>
                <Text style={styles.metaText}>
                  Beneficiary: {activeCycle.currentBeneficiaryName || 'Assigned'} · Expected ₹{activeCycle.totalExpectedPerPeriod}
                </Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Circle Modules</Text>
              <View style={styles.quickGrid}>
                {legacyKittyId && enabledCaps.has('KITTY_LEDGER') ? (
                  <TouchableOpacity
                    style={styles.quickAction}
                    onPress={() => router.push({ pathname: '/kitty-party/kittyPartyLedgerScreen', params: { circleId: legacyKittyId } } as any)}
                  >
                    <Ionicons name="wallet-outline" size={18} color="#4F46E5" />
                    <Text style={styles.quickActionText}>Open Kitty Ledger</Text>
                  </TouchableOpacity>
                ) : null}
                {legacyKittyId && enabledCaps.has('GAMES') ? (
                  <TouchableOpacity
                    style={styles.quickAction}
                    onPress={() => router.push({ pathname: '/kitty-party/kittyPartyHousieScreen', params: { circleId: legacyKittyId } } as any)}
                  >
                    <Ionicons name="dice-outline" size={18} color="#FF5722" />
                    <Text style={styles.quickActionText}>Play Live Tambola</Text>
                  </TouchableOpacity>
                ) : null}
                {legacyKittyId && enabledCaps.has('FEED_POLLS') ? (
                  <TouchableOpacity
                    style={styles.quickAction}
                    onPress={() => router.push({ pathname: '/kitty-party/kittyPartyFeedScreen', params: { circleId: legacyKittyId } } as any)}
                  >
                    <Ionicons name="newspaper-outline" size={18} color="#4F46E5" />
                    <Text style={styles.quickActionText}>Posts &amp; Polls</Text>
                  </TouchableOpacity>
                ) : null}
                {legacyKittyId && enabledCaps.has('VENDORS') ? (
                  <TouchableOpacity
                    style={styles.quickAction}
                    onPress={() => router.push({ pathname: '/kitty-party/kittyPartyVendorPackagesScreen', params: { circleId: legacyKittyId } } as any)}
                  >
                    <Ionicons name="storefront-outline" size={18} color="#4F46E5" />
                    <Text style={styles.quickActionText}>Party Vendors</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </View>
        )}

        {tab === 'chat' && (
          <View style={styles.sectionStack}>
            {legacyGroupId ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Live Circle Chat</Text>
                <View style={styles.chatInputRow}>
                  <TextInput
                    style={styles.input}
                    value={msgText}
                    onChangeText={setMsgText}
                    placeholder="Write a message..."
                  />
                  <TouchableOpacity style={styles.primaryBtn} disabled={sending} onPress={() => void handleSendMessage()}>
                    <Text style={styles.primaryBtnText}>Send</Text>
                  </TouchableOpacity>
                </View>
                {messages.length === 0 ? (
                  <Text style={styles.metaText}>No messages yet. Start the conversation!</Text>
                ) : (
                  messages.slice(0, 25).map((m) => (
                    <View key={m.id} style={styles.msgItem}>
                      <Text style={styles.msgSender}>{m.senderName || `Member #${m.senderId}`}</Text>
                      <Text style={styles.msgBody}>{m.content}</Text>
                    </View>
                  ))
                )}
              </View>
            ) : null}
            {legacyKittyId && enabledCaps.has('FEED_POLLS') ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: '/kitty-party/kittyPartyFeedScreen', params: { circleId: legacyKittyId } } as any)}
              >
                <Text style={styles.primaryBtnText}>Open Circle Feed &amp; Polls</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {tab === 'events' && (
          <View style={styles.sectionStack}>
            {orderedHostMembers.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>HOST ROTATION · {hostCadence}</Text>
                {orderedHostMembers.slice(0, 4).map((m, idx) => (
                  <View key={m.memberId} style={styles.rowItem}>
                    <Text style={styles.rowLabel}>Rotation #{idx + 1}</Text>
                    <Text style={styles.rowValue}>{m.fullName || `Member #${m.userId}`} hosts</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {legacyKittyId ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: '/kitty-party/kittyPartyEventScreen', params: { circleId: legacyKittyId } } as any)}
              >
                <Text style={styles.primaryBtnText}>Manage Gatherings &amp; Attendance ({kittyEvents.length})</Text>
              </TouchableOpacity>
            ) : null}
            {events.map((ev) => (
              <View key={ev.id} style={styles.card}>
                <Text style={styles.cardTitle}>{ev.title}</Text>
                <Text style={styles.metaText}>{ev.location || 'Community Venue'}</Text>
                <View style={styles.rsvpRow}>
                  {(['GOING', 'MAYBE', 'NOT_GOING'] as const).map((status) => (
                    <TouchableOpacity
                      key={status}
                      style={[styles.rsvpBtn, ev.rsvpStatus === status && styles.rsvpBtnActive]}
                      onPress={() => void handleRsvp(ev.id, status)}
                    >
                      <Text style={[styles.rsvpText, ev.rsvpStatus === status && styles.rsvpTextActive]}>
                        {status.replace('_', ' ')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'expenses' && (
          <View style={styles.sectionStack}>
            {legacyKittyId ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: '/kitty-party/kittyPartyExpenseScreen', params: { circleId: legacyKittyId } } as any)}
              >
                <Text style={styles.primaryBtnText}>Open Party Bill Split &amp; Settlements</Text>
              </TouchableOpacity>
            ) : null}
            {legacyGroupId ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Add Circle Expense</Text>
                <TextInput style={[styles.input, { marginBottom: 8 }]} value={expDesc} onChangeText={setExpDesc} placeholder="Expense description" />
                <TextInput style={[styles.input, { marginBottom: 8 }]} value={expAmt} onChangeText={setExpAmt} keyboardType="numeric" placeholder="Amount ₹" />
                <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleAddExpense()}>
                  <Text style={styles.primaryBtnText}>Add Shared Expense</Text>
                </TouchableOpacity>
                {expenses.map((ex) => (
                  <View key={ex.id} style={styles.rowItem}>
                    <Text style={styles.rowLabel}>{ex.description}</Text>
                    <Text style={styles.rowValue}>₹{ex.amount}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        )}

        {tab === 'kitty' && legacyKittyId ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>RECORD-ONLY COMPLIANCE MODE</Text>
            <Text style={styles.cardTitle}>Kitty Savings &amp; Rotation Ledger</Text>
            <Text style={styles.metaText}>Track monthly contributions, UPI receipts, and beneficiary payout rotation.</Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12 }]}
              onPress={() => router.push({ pathname: '/kitty-party/kittyPartyLedgerScreen', params: { circleId: legacyKittyId } } as any)}
            >
              <Text style={styles.primaryBtnText}>Open Full Kitty Ledger</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {tab === 'play' && legacyKittyId ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>90-BALL LIVE GAME ROOM</Text>
            <Text style={styles.cardTitle}>Mana Play — Live Tambola</Text>
            <Text style={styles.metaText}>Host 90-ball Tambola games, claim verified patterns, and track fun points.</Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12, backgroundColor: '#FF5722' }]}
              onPress={() => router.push({ pathname: '/kitty-party/kittyPartyHousieScreen', params: { circleId: legacyKittyId } } as any)}
            >
              <Text style={styles.primaryBtnText}>Launch Live Tambola Room</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {tab === 'members' && (
          <View style={styles.sectionStack}>
            {admin && joinRequests.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Pending Join Requests ({joinRequests.length})</Text>
                {joinRequests.map((req) => (
                  <View key={req.id} style={styles.rowItem}>
                    <Text style={styles.rowLabel}>{req.fullName || `User #${req.userId}`}</Text>
                    <TouchableOpacity
                      style={styles.approveChip}
                      onPress={() => void socialHubService.approveJoinRequest(circle.id, req.id).then(load)}
                    >
                      <Text style={styles.approveText}>Approve</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Members ({members.length})</Text>
              {members.map((m) => (
                <View key={m.memberId} style={styles.rowItem}>
                  <Text style={styles.rowLabel}>{m.fullName || `User #${m.userId}`}</Text>
                  <Text style={styles.rowValue}>{m.roleCode}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Circle Capabilities</Text>
              {capabilities.map((cap) => {
                const code = cap.capabilityCode;
                const canToggle = admin && code !== 'MEMBERSHIP' && writable.has(code);
                return (
                  <View key={code} style={styles.rowItem}>
                    <Text style={styles.rowLabel}>{SOCIAL_HUB_CAPABILITY_LABELS[code] ?? code}</Text>
                    <Switch
                      value={Boolean(cap.enabled)}
                      disabled={!canToggle || savingCap === code}
                      onValueChange={(val) => handleToggleCapability(code, val)}
                      trackColor={{ false: '#CBD5E1', true: '#A5B4FC' }}
                      thumbColor={cap.enabled ? '#4F46E5' : '#F8FAFC'}
                    />
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4FF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#F0F4FF' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  rolePill: { backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleText: { fontSize: 11, fontWeight: '700', color: '#4F46E5' },
  heroCard: { backgroundColor: '#1E1B4B', paddingHorizontal: 16, paddingVertical: 14 },
  heroTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  heroSubtitle: { fontSize: 12, color: '#C7D2FE', marginTop: 3 },
  tabsWrap: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabsScroll: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  tabPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F9' },
  tabPillActive: { backgroundColor: '#4F46E5' },
  tabPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabPillTextActive: { color: '#FFFFFF' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  sectionStack: { gap: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: '#4F46E5', letterSpacing: 0.8, marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0D0D2B', marginBottom: 6 },
  metaText: { fontSize: 12, color: '#6B7094' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  quickAction: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  quickActionText: { fontSize: 12, fontWeight: '700', color: '#0D0D2B' },
  primaryBtn: { backgroundColor: '#4F46E5', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  chatInputRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  input: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13 },
  msgItem: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  msgSender: { fontSize: 11, fontWeight: '700', color: '#6B7094' },
  msgBody: { fontSize: 13, color: '#0D0D2B', marginTop: 2 },
  rowItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  rowLabel: { fontSize: 13, fontWeight: '600', color: '#0D0D2B' },
  rowValue: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  rsvpRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  rsvpBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9' },
  rsvpBtnActive: { backgroundColor: '#4F46E5' },
  rsvpText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  rsvpTextActive: { color: '#FFFFFF' },
  approveChip: { backgroundColor: '#10B981', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  approveText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  title: { fontSize: 18, fontWeight: '700', color: '#0D0D2B', marginBottom: 12 },
});
