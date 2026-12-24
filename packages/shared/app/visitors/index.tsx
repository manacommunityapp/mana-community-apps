import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, BackHandler, Modal, TextInput, Share,
  RefreshControl, ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { COLORS, SHADOWS, RADIUS, SPACING } from '@/constants/config';
import { THEME } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { visitorService, VisitorDto, PreApproveVisitorRequest } from '@/services/visitorService';
import { visitorApprovalService } from '@/services/visitorApprovalService';
import { expressDeliveryService } from '@/services/expressDeliveryService';
import { offlineSyncService } from '@/services/offlineSyncService';
import GatePassQR from '@/components/common/GatePassQR';
import { LoadFailed } from '@/components/common/LoadFailed';
import { getBrandIconForText } from '@/components/common/BrandIcon';

type VisitorStatus = 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'DENIED' | 'EXPIRED' | 'CANCELLED';
type VisitorType = 'GUEST' | 'DELIVERY' | 'CAB' | 'SERVICE';
type TabKey = 'active' | 'history';

interface VisitorEntry {
  id: number;
  name: string;
  type: VisitorType;
  purpose: string;
  vehicleNumber?: string;
  expectedAt: string;
  status: VisitorStatus;
  flat: string;
  passCode: string;
}

const VISITOR_TYPE_CONFIG: Record<VisitorType, { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = {
  GUEST:    { label: 'Guest',       icon: 'person-outline',    color: COLORS.primary, bg: '#EEF2FF' },
  DELIVERY: { label: 'Delivery',    icon: 'cube-outline',      color: '#D97706',      bg: '#FEF3C7' },
  CAB:      { label: 'Cab / Taxi',  icon: 'car-outline',       color: '#2563EB',      bg: '#DBEAFE' },
  SERVICE:  { label: 'Service Tech',icon: 'construct-outline', color: '#059669',      bg: '#D1FAE5' },
};

const STATUS_META: Record<VisitorStatus, { label: string; color: string; bg: string }> = {
  EXPECTED:    { label: 'Expected',   color: '#D97706', bg: '#FEF3C7' },
  CHECKED_IN:  { label: 'Inside Gate',color: '#059669', bg: '#D1FAE5' },
  CHECKED_OUT: { label: 'Departed',   color: '#64748B', bg: '#F1F5F9' },
  DENIED:      { label: 'Denied Entry',color: '#EF4444', bg: '#FEE2E2' },
  EXPIRED:     { label: 'Expired',    color: '#64748B', bg: '#F1F5F9' },
  CANCELLED:   { label: 'Cancelled',  color: '#64748B', bg: '#F1F5F9' },
};

export default function VisitorsScreen() {
  const router = useRouter();
  const { action, type, tab: initialTab } = useLocalSearchParams<{ action?: string; type?: string; tab?: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [tab, setTab] = useState<TabKey>('active');
  const [localVisitors, setLocalVisitors] = useState<VisitorEntry[]>([]);
  const [isPreApproveModal, setIsPreApproveModal] = useState(false);
  const [selectedPass, setSelectedPass] = useState<VisitorEntry | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Cab ETA notes (resident-written notes per cab visitor id)
  const [cabEtaNotes, setCabEtaNotes] = useState<Record<number, string>>({});
  const [etaEditId, setEtaEditId] = useState<number | null>(null);
  const [etaInput, setEtaInput] = useState('');
  const [createError, setCreateError] = useState('');

  // Express Delivery Preferences (Swiggy, Zomato, Blinkit, etc.)
  const [showDeliveryPrefModal, setShowDeliveryPrefModal] = useState(false);
  const [deliveryPref, setDeliveryPref] = useState({
    autoApproveSwiggy: true,
    autoApproveZomato: true,
    autoApproveBlinkit: true,
    autoApproveZepto: true,
    autoApproveAmazon: true,
    defaultLeaveAtGate: false,
    deliveryInstructions: 'Leave parcel outside door and ring bell once.',
  });

  useEffect(() => {
    const communityId = Number(user?.communityId);
    const flatNumber = user?.flatNumber || user?.flatNo || '';
    if (!Number.isFinite(communityId) || communityId <= 0 || !flatNumber) return;
    expressDeliveryService.getPreferences(communityId, flatNumber)
      .then(pref => {
        setDeliveryPref({
          autoApproveSwiggy: pref.autoApproveSwiggy ?? true,
          autoApproveZomato: pref.autoApproveZomato ?? true,
          autoApproveBlinkit: pref.autoApproveBlinkit ?? true,
          autoApproveZepto: pref.autoApproveZepto ?? true,
          autoApproveAmazon: pref.autoApproveAmazon ?? true,
          defaultLeaveAtGate: Boolean(pref.defaultLeaveAtGate),
          deliveryInstructions: pref.deliveryInstructions || '',
        });
      })
      .catch(() => {});
  }, [user]);

  const handleSaveDeliveryPref = async () => {
    const communityId = Number(user?.communityId);
    const flatNumber = user?.flatNumber || user?.flatNo || '';
    if (!Number.isFinite(communityId) || communityId <= 0 || !flatNumber) {
      Alert.alert('Profile incomplete', 'Your community or flat could not be determined.');
      return;
    }
    try {
      await expressDeliveryService.updatePreferences({
        communityId,
        flatNumber,
        ...deliveryPref,
        autoApproveOther: true,
      });
      setShowDeliveryPrefModal(false);
    } catch (e: any) {
      Alert.alert('Not saved', e?.message || 'Your delivery preferences were not saved.');
    }
  };

  // Walk-in approval count — polls every 10s to show urgent banner
  const { data: pendingCount = 0 } = useQuery<number>({
    queryKey: ['visitors', 'pending-count'],
    queryFn: () => visitorApprovalService.getPendingCount(),
    refetchInterval: 10_000,
    staleTime: 5_000,
  });

  // Form State
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestVehicle, setGuestVehicle] = useState('');
  const [guestType, setGuestType] = useState<VisitorType>('GUEST');
  const [guestPurpose, setGuestPurpose] = useState('');
  const [guestValidFrom, setGuestValidFrom] = useState('');
  const [guestValidUntil, setGuestValidUntil] = useState('');

  useEffect(() => {
    if (initialTab === 'active' || initialTab === 'history') {
      setTab(initialTab);
    }
    if (type) {
      const normalized = String(type).toUpperCase();
      if (normalized === 'GUEST' || normalized === 'DELIVERY' || normalized === 'CAB' || normalized === 'SERVICE') {
        setGuestType(normalized);
      }
    }
    if (action === 'preapprove') {
      setIsPreApproveModal(true);
    }
  }, [action, type, initialTab]);

  const goHome = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/tabs/feed');
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (selectedPass) {
          setSelectedPass(null);
          return true;
        }
        if (isPreApproveModal) {
          setIsPreApproveModal(false);
          return true;
        }
        goHome();
        return true;
      });
      return () => sub.remove();
    }, [goHome, selectedPass, isPreApproveModal])
  );

  const mapDtoToEntry = useCallback((dto: VisitorDto): VisitorEntry => {
    let mappedStatus: VisitorStatus = 'EXPECTED';
    const st = dto.status ? dto.status.toUpperCase() : 'EXPECTED';
    if (st === 'CHECKED_IN') mappedStatus = 'CHECKED_IN';
    else if (st === 'CHECKED_OUT') mappedStatus = 'CHECKED_OUT';
    else if (st === 'DENIED' || st === 'REJECTED') mappedStatus = 'DENIED';
    // Finished passes are history, not visitors still to come.
    else if (st === 'EXPIRED') mappedStatus = 'EXPIRED';
    else if (st === 'CANCELLED') mappedStatus = 'CANCELLED';
    else mappedStatus = 'EXPECTED';

    let mappedType: VisitorType = 'GUEST';
    const tp = dto.passType ? dto.passType.toUpperCase() : 'GUEST';
    if (tp === 'DELIVERY') mappedType = 'DELIVERY';
    else if (tp === 'CAB') mappedType = 'CAB';
    else if (tp === 'SERVICE') mappedType = 'SERVICE';
    else mappedType = 'GUEST';

    let expectedDisplay = 'Today';
    if (dto.expectedAt) {
      expectedDisplay = dto.expectedAt.includes('T')
        ? dto.expectedAt.replace('T', ' ').slice(0, 16)
        : dto.expectedAt;
    }

    return {
      id: dto.id,
      name: dto.visitorName,
      type: mappedType,
      purpose: dto.purpose || `${VISITOR_TYPE_CONFIG[mappedType]?.label || 'Visitor'} Entry`,
      vehicleNumber: dto.vehicleNumber || undefined,
      expectedAt: expectedDisplay,
      status: mappedStatus,
      flat:
        dto.flatNumber ||
        (user?.flatNumber || user?.flatNo
          ? `Tower ${user?.tower || 'A'} - Unit ${user?.flatNumber || user?.flatNo}`
          : '—'),
      passCode: dto.passCode,
    };
  }, [user]);

  // ── 1. Fetch Live Visitor Logs ──────────────────────────────────────────────
  const {
    data: rawVisitors,
    isLoading,
    isError,
    refetch,
  } = useQuery<VisitorDto[]>({
    queryKey: ['visitors', 'my-visitors'],
    queryFn: () => visitorService.getMyVisitors(),
    staleTime: 15_000,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  // Merge live API visitors with passes created during this session.
  const visitors: VisitorEntry[] = useMemo(() => {
    const live = rawVisitors && rawVisitors.length > 0 ? rawVisitors.map(mapDtoToEntry) : [];
    const liveIds = new Set(live.map(v => v.id));
    const nonOverlappingLocal = localVisitors.filter(v => !liveIds.has(v.id));
    return [...nonOverlappingLocal, ...live];
  }, [rawVisitors, localVisitors, mapDtoToEntry]);

  // ── 2. Optimistic Pre-Approve Visitor Mutation with Snapshot Rollback ───────
  const preApproveMutation = useMutation<
    VisitorDto,
    Error,
    PreApproveVisitorRequest,
    { previousVisitors?: VisitorDto[]; tempId: number }
  >({
    mutationFn: (req: PreApproveVisitorRequest) => visitorService.preApprove(req),
    onMutate: async (req) => {
      // 1. Cancel active refetches so stale reads cannot overwrite optimistic entry
      await queryClient.cancelQueries({ queryKey: ['visitors', 'my-visitors'] });

      // 2. Capture exact cache snapshot for deterministic rollback
      const previousVisitors = queryClient.getQueryData<VisitorDto[]>(['visitors', 'my-visitors']);
      const tempId = -Date.now();

      const optimisticDto: VisitorDto = {
        id: tempId,
        passCode: 'SYNCING…',
        visitorName: req.visitorName,
        visitorPhone: req.visitorPhone,
        vehicleNumber: req.vehicleNumber,
        purpose: req.purpose || 'Guest Entry',
        passType: req.passType,
        status: 'EXPECTED',
        flatNumber: req.flatNumber,
        expectedAt: 'Today, Syncing…',
      };

      // 3. Optimistically prepend to React Query cache immediately
      queryClient.setQueryData<VisitorDto[]>(['visitors', 'my-visitors'], (old = []) => [
        optimisticDto,
        ...old,
      ]);
      setIsPreApproveModal(false);

      return { previousVisitors, tempId };
    },
    onSuccess: (res, _req, context) => {
      // Replace optimistic temp item with authoritative server record (signed QR passCode)
      queryClient.setQueryData<VisitorDto[]>(['visitors', 'my-visitors'], (old = []) =>
        [res, ...old.filter(item => item.id !== context?.tempId && item.id !== res.id)]
      );
      const newEntry = mapDtoToEntry(res);
      setLocalVisitors(prev => [newEntry, ...prev]);
      setGuestName(''); setGuestPhone(''); setGuestVehicle(''); setGuestPurpose('');
      setGuestValidFrom(''); setGuestValidUntil('');
      setSelectedPass(newEntry);
    },
    onError: (err, _req, context) => {
      // 4. Deterministic cache rollback on rejection/error
      queryClient.setQueryData(['visitors', 'my-visitors'], context?.previousVisitors);

      // Roll back UI & restore modal with clear error (never synthesize unverified local passes)
      setCreateError(
        !offlineSyncService.isOnline
          ? 'You appear to be offline. Connect to the internet to create a verified gate pass.'
          : err?.message || 'Could not create visitor pass. Rolled back.'
      );
      setIsPreApproveModal(true);
    },
    onSettled: () => {
      // 5. Reconcile with server truth
      queryClient.invalidateQueries({ queryKey: ['visitors'] });
    },
  });

  const handleCreatePass = () => {
    if (!guestName.trim()) {
      setCreateError('Please enter visitor or company name.');
      return;
    }
    const flatNo = user?.flatNumber || user?.flatNo;
    const communityId = Number(user?.communityId);
    if (!Number.isFinite(communityId) || communityId <= 0 || !flatNo) {
      setCreateError('Your community or flat could not be determined. Please update your profile.');
      return;
    }
    setCreateError('');
    const flatStr = `Tower ${user?.tower || 'A'} - Unit ${flatNo}`;
    preApproveMutation.mutate({
      visitorName: guestName.trim(),
      visitorPhone: guestPhone.trim() || undefined,
      vehicleNumber: guestVehicle.trim() || undefined,
      passType: guestType,
      purpose: guestPurpose.trim() || `${VISITOR_TYPE_CONFIG[guestType].label} Entry`,
      flatNumber: flatStr,
      validFrom: guestValidFrom.trim() || undefined,
      validUntil: guestValidUntil.trim() || undefined,
    });
  };

  const handleSharePass = async (entry: VisitorEntry) => {
    try {
      await Share.share({
        message: `Mana Community Gate Pass\nVisitor: ${entry.name}\nPasscode: ${entry.passCode}\nDestination: ${entry.flat}\nPurpose: ${entry.purpose}`,
      });
    } catch {}
  };

  const handleAllowEntry = async (id: number) => {
    try {
      await visitorService.checkIn(id);
      queryClient.invalidateQueries({ queryKey: ['visitors'] });
      setLocalVisitors(prev => prev.map(v => v.id === id ? { ...v, status: 'CHECKED_IN' as VisitorStatus } : v));
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Unable to check in visitor.');
    }
  };

  const handleDenyEntry = async (id: number) => {
    try {
      await visitorService.denyEntry(id);
      queryClient.invalidateQueries({ queryKey: ['visitors'] });
      setLocalVisitors(prev => prev.map(v => v.id === id ? { ...v, status: 'DENIED' as VisitorStatus } : v));
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Unable to deny visitor.');
    }
  };

  const handleCheckOut = async (id: number) => {
    try {
      await visitorService.checkOut(id);
      queryClient.invalidateQueries({ queryKey: ['visitors'] });
      setLocalVisitors(prev => prev.map(v => v.id === id ? { ...v, status: 'CHECKED_OUT' as VisitorStatus } : v));
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Unable to check out visitor.');
    }
  };

  const filtered = useMemo(() => {
    if (tab === 'active') {
      return visitors.filter(v => v.status === 'EXPECTED' || v.status === 'CHECKED_IN');
    }
    return visitors.filter(v => v.status === 'CHECKED_OUT' || v.status === 'DENIED' || v.status === 'EXPIRED' || v.status === 'CANCELLED');
  }, [tab, visitors]);

  const insideCount = useMemo(() => visitors.filter(v => v.status === 'CHECKED_IN').length, [visitors]);
  const expectedCount = useMemo(() => visitors.filter(v => v.status === 'EXPECTED').length, [visitors]);

  const renderVisitor = ({ item }: { item: VisitorEntry }) => {
    const typeMeta = VISITOR_TYPE_CONFIG[item.type];
    const statusMeta = STATUS_META[item.status];

    return (
      <View style={s.card}>
        <View style={s.cardHeader}>
          <View style={[s.typeIconBox, { backgroundColor: typeMeta.bg }]}>
            <Ionicons name={typeMeta.icon} size={22} color={typeMeta.color} />
          </View>
          <View style={{ flex: 1, marginLeft: SPACING.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 }}>
                {getBrandIconForText(item.name || item.purpose, 16)}
                <Text style={s.visitorName} numberOfLines={1}>{item.name}</Text>
              </View>
              <View style={[s.statusBadge, { backgroundColor: statusMeta.bg }]}>
                <Text style={[s.statusText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
              </View>
            </View>
            <Text style={s.visitorPurpose} numberOfLines={1}>{item.purpose}</Text>
          </View>
        </View>

        {/* Metadata & Vehicle */}
        <View style={s.cardMetaBar}>
          <View style={s.metaItem}>
            <Ionicons name="time-outline" size={13} color={COLORS.textMuted} />
            <Text style={s.metaText}>{item.expectedAt}</Text>
          </View>
          {item.vehicleNumber && (
            <View style={s.vehicleBadge}>
              <Ionicons name="car-outline" size={12} color={COLORS.primary} />
              <Text style={s.vehicleText}>{item.vehicleNumber}</Text>
            </View>
          )}
          <View style={s.passPill}>
            <Text style={s.passPillText}>{item.passCode}</Text>
          </View>
        </View>

        {/* Action Bar */}
        <View style={s.cardFooter}>
          <TouchableOpacity
            style={s.sharePassBtn}
            onPress={() => setSelectedPass(item)}
            activeOpacity={0.7}
          >
            <Ionicons name="qr-code-outline" size={15} color={COLORS.primary} />
            <Text style={s.sharePassBtnText}>View Pass</Text>
          </TouchableOpacity>

          {item.status === 'EXPECTED' && (
            <View style={s.gateDecisionRow}>
              <TouchableOpacity
                style={s.denyBtn}
                onPress={() => handleDenyEntry(item.id)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={15} color="#EF4444" />
                <Text style={s.denyBtnText}>Deny</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.allowBtn}
                onPress={() => handleAllowEntry(item.id)}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                <Text style={s.allowBtnText}>Allow Entry</Text>
              </TouchableOpacity>
            </View>
          )}

          {item.status === 'CHECKED_IN' && (
            <TouchableOpacity
              style={s.checkOutBtn}
              onPress={() => handleCheckOut(item.id)}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={15} color="#475569" />
              <Text style={s.checkOutBtnText}>Check Out</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Cab ETA tracker — only for expected cab visitors */}
        {item.type === 'CAB' && item.status === 'EXPECTED' && (
          <View style={s.cabEtaRow}>
            <View style={s.cabEtaLeft}>
              <Ionicons name="navigate-circle-outline" size={15} color="#2563EB" />
              <Text style={s.cabEtaLabel}>ETA: {item.expectedAt}</Text>
              {cabEtaNotes[item.id] ? (
                <View style={s.cabEtaNoteChip}>
                  <Text style={s.cabEtaNoteText} numberOfLines={1}>{cabEtaNotes[item.id]}</Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => { setEtaEditId(item.id); setEtaInput(cabEtaNotes[item.id] || ''); }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Text style={s.cabEtaEditBtn}>{cabEtaNotes[item.id] ? 'Edit Note' : '+ Note'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* ── Screen Header ── */}
      <View style={s.header}>
        <TouchableOpacity onPress={goHome} style={s.headerBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.headerTitle}>Gate & Visitors</Text>
          <Text style={s.headerSub}>Pre-approve & monitor visitor access</Text>
        </View>
        <TouchableOpacity
          onPress={() => setIsPreApproveModal(true)}
          style={s.preApproveBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={s.preApproveBtnText}>Invite</Text>
        </TouchableOpacity>
      </View>

      {/* ── Summary Stats ── */}
      <View style={s.statsRow}>
        <View style={s.statCard}>
          <View style={[s.statDot, { backgroundColor: '#059669' }]} />
          <Text style={s.statVal}>{insideCount}</Text>
          <Text style={s.statLabel}>Inside Society</Text>
        </View>
        <View style={s.statCard}>
          <View style={[s.statDot, { backgroundColor: '#D97706' }]} />
          <Text style={s.statVal}>{expectedCount}</Text>
          <Text style={s.statLabel}>Expected Today</Text>
        </View>
        <TouchableOpacity
          style={[s.statCard, { backgroundColor: '#EEF2FF', borderColor: 'rgba(99, 102, 241, 0.2)' }]}
          onPress={() => setIsPreApproveModal(true)}
        >
          <Ionicons name="shield-checkmark" size={18} color={COLORS.primary} />
          <Text style={[s.statVal, { color: COLORS.primary }]}>+ Pass</Text>
          <Text style={[s.statLabel, { color: COLORS.primary }]}>Pre-Approve</Text>
        </TouchableOpacity>
      </View>

      {/* ── Walk-In Approval Alert Banner ── */}
      {pendingCount > 0 && (
        <TouchableOpacity
          style={s.walkInAlertBanner}
          onPress={() => router.push('/visitors/pending-approvals')}
          activeOpacity={0.85}
        >
          <View style={s.walkInAlertIconWrap}>
            <Ionicons name="notifications" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.walkInAlertTitle}>
              {pendingCount} visitor{pendingCount > 1 ? 's' : ''} waiting at gate!
            </Text>
            <Text style={s.walkInAlertSub}>Tap to Allow or Deny entry</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </TouchableOpacity>
      )}

      {/* ── Quick Links: Approvals / Whitelist / Watchlist ── */}
      <View style={s.quickLinksRow}>
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/pending-approvals')}
          activeOpacity={0.8}
        >
          <Ionicons name="notifications-outline" size={16} color="#D97706" />
          <Text style={[s.quickLinkText, { color: '#D97706' }]}>Approvals</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/whitelist')}
          activeOpacity={0.8}
        >
          <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.primary} />
          <Text style={s.quickLinkText}>Whitelist</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/watchlist')}
          activeOpacity={0.8}
        >
          <Ionicons name="warning-outline" size={16} color="#DC2626" />
          <Text style={[s.quickLinkText, { color: '#DC2626' }]}>Watchlist</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/group-invite')}
          activeOpacity={0.8}
        >
          <Ionicons name="people-outline" size={16} color="#7C3AED" />
          <Text style={[s.quickLinkText, { color: '#7C3AED' }]}>Group Invite</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/intercom')}
          activeOpacity={0.8}
        >
          <Ionicons name="videocam-outline" size={16} color="#0891B2" />
          <Text style={[s.quickLinkText, { color: '#0891B2' }]}>Intercom</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => router.push('/visitors/packages')}
          activeOpacity={0.8}
        >
          <Ionicons name="cube-outline" size={16} color="#D97706" />
          <Text style={[s.quickLinkText, { color: '#D97706' }]}>Packages</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
        <View style={s.quickLinkDivider} />
        <TouchableOpacity
          style={s.quickLinkBtn}
          onPress={() => setShowDeliveryPrefModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="flash-outline" size={16} color="#EA580C" />
          <Text style={[s.quickLinkText, { color: '#EA580C' }]}>Express</Text>
          <Ionicons name="chevron-forward" size={13} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      {/* ── Tabs (Active / History) ── */}
      <View style={s.tabBar}>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'active' && s.tabBtnActive]}
          onPress={() => setTab('active')}
        >
          <Text style={[s.tabText, tab === 'active' && s.tabTextActive]}>
            Active Visitors ({insideCount + expectedCount})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'history' && s.tabBtnActive]}
          onPress={() => setTab('history')}
        >
          <Text style={[s.tabText, tab === 'history' && s.tabTextActive]}>
            Visitor Log & History
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Visitor List ── */}
      <FlatList
        data={filtered}
        keyExtractor={item => String(item.id)}
        renderItem={renderVisitor}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={s.emptyState}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={[s.emptySub, { marginTop: 12 }]}>Loading visitor logs...</Text>
            </View>
          ) : isError ? (
            <LoadFailed onRetry={() => void refetch()} message="Could not load visitor passes." />
          ) : (
            <View style={s.emptyState}>
              <Ionicons name="shield-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No visitors to display</Text>
              <Text style={s.emptySub}>Pre-approve guests or delivery agents to speed up check-in</Text>
            </View>
          )
        }
      />

      {/* ── Pre-Approve Visitor Modal ── */}
      <Modal visible={isPreApproveModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>Pre-Approve Visitor</Text>
                <Text style={s.modalSubtitle}>Generate an instant gate access pass</Text>
              </View>
              <TouchableOpacity onPress={() => setIsPreApproveModal(false)} style={s.modalCloseBtn}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Type Selector */}
            <Text style={s.inputLabel}>Visitor Type</Text>
            <View style={s.typeSelectorRow}>
              {(['GUEST', 'DELIVERY', 'CAB', 'SERVICE'] as VisitorType[]).map((t) => {
                const isSelected = guestType === t;
                const meta = VISITOR_TYPE_CONFIG[t];
                return (
                  <TouchableOpacity
                    key={t}
                    style={[s.typeChip, isSelected && s.typeChipSelected]}
                    onPress={() => setGuestType(t)}
                  >
                    <Ionicons
                      name={meta.icon}
                      size={16}
                      color={isSelected ? '#FFFFFF' : COLORS.textSecondary}
                    />
                    <Text style={[s.typeChipText, isSelected && s.typeChipTextSelected]}>
                      {meta.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Input fields */}
            <Text style={s.inputLabel}>Visitor / Company Name *</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Swiggy, Ramesh Sharma, Urban Co"
              placeholderTextColor={COLORS.textMuted}
              value={guestName}
              onChangeText={setGuestName}
            />

            <Text style={s.inputLabel}>Purpose / Note</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Dinner, Grocery Delivery, AC Repair"
              placeholderTextColor={COLORS.textMuted}
              value={guestPurpose}
              onChangeText={setGuestPurpose}
            />

            <View style={{ flexDirection: 'row', gap: SPACING.md }}>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Phone (Optional)</Text>
                <TextInput
                  style={s.input}
                  placeholder="9876543210"
                  keyboardType="phone-pad"
                  placeholderTextColor={COLORS.textMuted}
                  value={guestPhone}
                  onChangeText={setGuestPhone}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Vehicle No (Optional)</Text>
                <TextInput
                  style={s.input}
                  placeholder="KA-01-AB-1234"
                  autoCapitalize="characters"
                  placeholderTextColor={COLORS.textMuted}
                  value={guestVehicle}
                  onChangeText={setGuestVehicle}
                />
              </View>
            </View>

            {/* Time Window */}
            <View style={{ flexDirection: 'row', gap: SPACING.md }}>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Valid From (Optional)</Text>
                <TextInput
                  style={s.input}
                  placeholder="e.g. 10:00 AM"
                  placeholderTextColor={COLORS.textMuted}
                  value={guestValidFrom}
                  onChangeText={setGuestValidFrom}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Valid Until (Optional)</Text>
                <TextInput
                  style={s.input}
                  placeholder="e.g. 08:00 PM"
                  placeholderTextColor={COLORS.textMuted}
                  value={guestValidUntil}
                  onChangeText={setGuestValidUntil}
                />
              </View>
            </View>

            {/* Modal Actions */}
            {createError ? (
              <View style={s.inlineError}>
                <Ionicons name="alert-circle-outline" size={14} color="#B91C1C" />
                <Text style={s.inlineErrorText}>{createError}</Text>
              </View>
            ) : null}
            <View style={s.modalActionRow}>
              <TouchableOpacity
                style={s.cancelBtn}
                onPress={() => { setIsPreApproveModal(false); setCreateError(''); }}
              >
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, preApproveMutation.isPending && { opacity: 0.7 }]}
                onPress={handleCreatePass}
                disabled={preApproveMutation.isPending}
              >
                {preApproveMutation.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={s.confirmBtnText}>Create Gate Pass</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Cab ETA Note Modal ── */}
      <Modal visible={etaEditId !== null} transparent animationType="slide" onRequestClose={() => setEtaEditId(null)}>
        <TouchableOpacity style={s.modalOverlay} onPress={() => setEtaEditId(null)} activeOpacity={1} />
        <View style={s.etaSheet}>
          <View style={s.etaSheetHandle} />
          <Text style={s.etaSheetTitle}>Cab ETA Note</Text>
          <Text style={s.etaSheetSub}>Add a note visible to the guard — e.g. "Running 15 min late" or cab number</Text>
          <TextInput
            style={s.etaInput}
            value={etaInput}
            onChangeText={setEtaInput}
            placeholder="e.g. Running late, new ETA 10:30 PM"
            placeholderTextColor={COLORS.textMuted}
            maxLength={80}
            autoFocus
          />
          <View style={s.etaActions}>
            <TouchableOpacity style={s.etaCancelBtn} onPress={() => setEtaEditId(null)}>
              <Text style={s.etaCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.etaSaveBtn}
              onPress={() => {
                if (etaEditId !== null) {
                  const note = etaInput.trim();
                  setCabEtaNotes(prev => note ? { ...prev, [etaEditId]: note } : Object.fromEntries(Object.entries(prev).filter(([k]) => Number(k) !== etaEditId)));
                }
                setEtaEditId(null);
              }}
            >
              <Text style={s.etaSaveText}>Save Note</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Express Delivery Partner Preferences Modal ── */}
      <Modal visible={showDeliveryPrefModal} transparent animationType="slide" onRequestClose={() => setShowDeliveryPrefModal(false)}>
        <TouchableOpacity style={s.modalOverlay} onPress={() => setShowDeliveryPrefModal(false)} activeOpacity={1} />
        <View style={s.deliverySheet}>
          <View style={s.etaSheetHandle} />
          <View style={s.deliverySheetHeader}>
            <View style={s.deliverySheetIconWrap}>
              <Ionicons name="flash" size={20} color="#EA580C" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.etaSheetTitle}>Express Delivery Clearance</Text>
              <Text style={s.etaSheetSub}>Pre-approve verified riders from partner delivery apps</Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
            {/* Quick toggle chips */}
            <View style={s.prefGrid}>
              {[
                { key: 'autoApproveBlinkit', name: 'Blinkit (10-min)', color: '#FACC15' },
                { key: 'autoApproveSwiggy', name: 'Swiggy / Instamart', color: '#EA580C' },
                { key: 'autoApproveZomato', name: 'Zomato', color: '#DC2626' },
                { key: 'autoApproveZepto', name: 'Zepto', color: '#9333EA' },
                { key: 'autoApproveAmazon', name: 'Amazon Express', color: '#2563EB' },
              ].map(platform => {
                const active = Boolean(deliveryPref[platform.key as keyof typeof deliveryPref]);
                return (
                  <TouchableOpacity
                    key={platform.key}
                    style={[s.prefRow, active && s.prefRowActive]}
                    onPress={() => setDeliveryPref(prev => ({ ...prev, [platform.key]: !prev[platform.key as keyof typeof deliveryPref] }))}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[s.partnerDot, { backgroundColor: platform.color }]} />
                      <Text style={s.prefLabel}>{platform.name}</Text>
                    </View>
                    <Ionicons
                      name={active ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={active ? COLORS.primary : COLORS.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Leave at Gate Toggle */}
            <TouchableOpacity
              style={[s.prefRow, deliveryPref.defaultLeaveAtGate && s.prefRowActive, { marginTop: 10 }]}
              onPress={() => setDeliveryPref(prev => ({ ...prev, defaultLeaveAtGate: !prev.defaultLeaveAtGate }))}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.prefLabel}>Leave Parcels at Security Gate</Text>
                  <Text style={s.prefSub}>Rider drops package at gate parcel hub without entering tower</Text>
                </View>
              </View>
              <Ionicons
                name={deliveryPref.defaultLeaveAtGate ? 'checkbox' : 'square-outline'}
                size={22}
                color={deliveryPref.defaultLeaveAtGate ? COLORS.primary : COLORS.textMuted}
              />
            </TouchableOpacity>

            {/* Doorstep Instructions */}
            <Text style={[s.etaSheetSub, { marginTop: 12, fontWeight: '600' }]}>Rider Instructions (sent on gate check-in):</Text>
            <TextInput
              style={[s.etaInput, { marginTop: 6 }]}
              value={deliveryPref.deliveryInstructions}
              onChangeText={text => setDeliveryPref(prev => ({ ...prev, deliveryInstructions: text }))}
              placeholder="e.g. Leave parcel outside door and ring bell once."
              placeholderTextColor={COLORS.textMuted}
              maxLength={120}
            />
          </ScrollView>

          <View style={[s.etaActions, { marginTop: 8 }]}>
            <TouchableOpacity style={s.etaCancelBtn} onPress={() => setShowDeliveryPrefModal(false)}>
              <Text style={s.etaCancelText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.etaSaveBtn, { backgroundColor: '#EA580C' }]} onPress={handleSaveDeliveryPref}>
              <Text style={s.etaSaveText}>Save Settings</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Gate Pass QR Modal ── */}
      <Modal visible={!!selectedPass} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={s.passModalCard}>
            {selectedPass && (
              <GatePassQR
                pass={{
                  passCode: selectedPass.passCode,
                  visitorName: selectedPass.name,
                  flat: selectedPass.flat,
                  purpose: selectedPass.purpose,
                  vehicleNumber: selectedPass.vehicleNumber,
                  status: selectedPass.status,
                  expectedAt: selectedPass.expectedAt,
                }}
                onClose={() => setSelectedPass(null)}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(99, 102, 241, 0.12)',
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontFamily: 'Outfit-Bold', fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 1, fontFamily: 'DMSans-Regular' },

  preApproveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    ...SHADOWS.sm,
  },
  preApproveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', fontFamily: 'Outfit-Bold' },

  statsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(99, 102, 241, 0.08)',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 2 },
  statVal: { fontSize: 16, fontWeight: '900', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  statLabel: { fontSize: 10, color: COLORS.textMuted, marginTop: 1, fontFamily: 'DMSans-Regular' },

  quickLinksRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(99, 102, 241, 0.08)',
  },
  quickLinkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  quickLinkText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: 'Outfit-Bold',
  },
  quickLinkDivider: {
    width: 1,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    marginVertical: 8,
  },

  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(99, 102, 241, 0.1)',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: '#F1F5F9',
  },
  tabBtnActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Outfit-Bold' },

  listContent: { padding: SPACING.md, gap: SPACING.md, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.15)',
    ...SHADOWS.md,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  typeIconBox: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  visitorName: { fontSize: 16, fontWeight: '800', color: THEME.textPrimary, fontFamily: 'Outfit-Bold', letterSpacing: -0.2 },
  visitorPurpose: { fontSize: 12, color: THEME.textSecondary, marginTop: 2, fontFamily: 'DMSans-Regular' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  cardMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginVertical: SPACING.md,
    flexWrap: 'wrap',
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  vehicleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  vehicleText: { fontSize: 10, fontWeight: '700', color: COLORS.primary, fontFamily: 'monospace' },
  passPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  passPillText: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary, fontFamily: 'monospace' },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  sharePassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  sharePassBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary, fontFamily: 'Outfit-Bold' },

  gateDecisionRow: { flexDirection: 'row', gap: 8 },
  denyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  denyBtnText: { fontSize: 11, fontWeight: '700', color: '#EF4444', fontFamily: 'Outfit-Bold' },
  allowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  allowBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },
  checkOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  checkOutBtnText: { fontSize: 11, fontWeight: '700', color: '#475569', fontFamily: 'Outfit-Bold' },

  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: SPACING.sm },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', paddingHorizontal: 30, fontFamily: 'DMSans-Regular' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  modalSubtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, fontFamily: 'DMSans-Regular' },
  modalCloseBtn: { padding: 4 },

  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
    marginTop: 8,
    fontFamily: 'DMSans-Medium',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
    fontFamily: 'DMSans-Regular',
  },

  typeSelectorRow: { flexDirection: 'row', gap: 6, marginBottom: SPACING.xs },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  typeChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  typeChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },
  typeChipTextSelected: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Outfit-Bold' },

  modalActionRow: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.lg },
  cancelBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },
  inlineError: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FEE2E2', borderRadius: RADIUS.sm, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 8 },
  inlineErrorText: { flex: 1, fontSize: 12, color: '#B91C1C', fontFamily: 'DMSans-Regular' },
  confirmBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  confirmBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },

  passModalCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  passHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  passBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  passBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.primary, fontFamily: 'Outfit-Bold' },
  passModalBody: { gap: 6 },
  passGuestName: { fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  passFlat: { fontSize: 12, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },

  passCodeBox: {
    backgroundColor: '#EEF2FF',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginVertical: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  passCodeLabel: { fontSize: 11, color: COLORS.primary, fontWeight: '700', fontFamily: 'Outfit-Bold', textTransform: 'uppercase' },
  passCodeVal: { fontSize: 26, fontWeight: '900', color: COLORS.primary, letterSpacing: 2, marginTop: 4, fontFamily: 'Outfit-Bold' },
  passCodeSub: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, fontFamily: 'DMSans-Regular' },

  passMetaList: { gap: 4, marginVertical: SPACING.xs },
  passMetaItem: { flexDirection: 'row', justifyContent: 'space-between' },
  passMetaKey: { fontSize: 12, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  passMetaVal: { fontSize: 12, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },

  passModalActions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md },
  whatsappShareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#25D366',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
  },
  whatsappShareBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontFamily: 'Outfit-Bold' },
  passDoneBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  passDoneBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontFamily: 'Outfit-Bold' },

  // Walk-in approval alert banner
  walkInAlertBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#DC2626', marginHorizontal: SPACING.md, marginBottom: SPACING.sm,
    borderRadius: RADIUS.lg, padding: SPACING.md, ...SHADOWS.sm,
  },
  walkInAlertIconWrap: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  walkInAlertTitle: { fontSize: 14, fontWeight: '800', color: '#fff' },
  walkInAlertSub: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 1 },

  // Cab ETA row
  cabEtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: '#DBEAFE',
    backgroundColor: '#EFF6FF',
    marginHorizontal: -SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
  },
  cabEtaLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, flexWrap: 'wrap' },
  cabEtaLabel: { fontSize: 11, color: '#1D4ED8', fontWeight: '600', fontFamily: 'DMSans-Medium' },
  cabEtaNoteChip: {
    backgroundColor: '#BFDBFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    maxWidth: 160,
  },
  cabEtaNoteText: { fontSize: 10, color: '#1E40AF', fontWeight: '600', fontFamily: 'DMSans-Medium' },
  cabEtaEditBtn: { fontSize: 11, color: '#2563EB', fontWeight: '700', fontFamily: 'Outfit-Bold' },

  // Cab ETA note edit bottom sheet
  etaSheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
    paddingBottom: 36,
    gap: 12,
  },
  etaSheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border, alignSelf: 'center', marginBottom: 4 },
  etaSheetTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  etaSheetSub: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18, fontFamily: 'DMSans-Regular' },
  etaInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.text,
    fontFamily: 'DMSans-Regular',
  },
  etaActions: { flexDirection: 'row', gap: 10 },
  etaCancelBtn: { flex: 1, paddingVertical: 13, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  etaCancelText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },
  etaSaveBtn: { flex: 2, paddingVertical: 13, borderRadius: RADIUS.md, backgroundColor: '#2563EB', alignItems: 'center' },
  etaSaveText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },

  // Express Delivery Preferences sheet
  deliverySheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
    paddingBottom: 36,
    gap: 8,
    ...SHADOWS.lg,
  },
  deliverySheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  deliverySheetIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center' },
  prefGrid: { gap: 6, marginTop: 4 },
  prefRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#F8FAFC', borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  prefRowActive: { borderColor: COLORS.primary, backgroundColor: '#F5F3FF' },
  partnerDot: { width: 10, height: 10, borderRadius: 5 },
  prefLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  prefSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2, fontFamily: 'DMSans-Regular' },
});

