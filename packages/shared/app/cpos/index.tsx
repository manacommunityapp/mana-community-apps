import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  FlatList,
  BackHandler,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import { ADMIN_PORTAL_ROLES } from '@/constants/permissions';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { cposService } from '@/services/cposService';
import type {
  PropertyUnitDto,
  MoveInOutNocDto,
  FlatDocumentDto,
  AIPropertyInsightDto,
  FloorPlanUnit,
  TowerSummary,
  TenantKycDocument,
  CrmLead,
  CrmLeadDocument,
  CrmEmailTemplate,
  CrmPipelineSummary,
  CrmLeadStage,
  CrmDealType,
  CrmLeadSource,
  KycStatus,
} from '@/types/cpos';

type TabKey = 'units' | 'directory' | 'tenants' | 'kyc' | 'noc' | 'vault' | 'crm' | 'commissions' | 'leases' | 'ai';

const CPOS_ADMIN_TABS = new Set<TabKey>(['tenants', 'kyc', 'crm', 'commissions', 'leases']);

const UNIT_STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  OCCUPIED: { label: 'Occupied', color: '#059669', bg: '#D1FAE5' },
  VACANT: { label: 'Vacant', color: '#DC2626', bg: '#FEE2E2' },
  RENTED: { label: 'Rented', color: '#2563EB', bg: '#DBEAFE' },
  UNDER_RENOVATION: { label: 'Renovation', color: '#D97706', bg: '#FEF3C7' },
};

const KYC_STATUS_CONFIG: Record<KycStatus, { label: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  VERIFIED: { label: 'Verified', color: '#059669', bg: '#D1FAE5', icon: 'checkmark-circle' },
  PENDING: { label: 'Pending', color: '#D97706', bg: '#FEF3C7', icon: 'time' },
  REJECTED: { label: 'Rejected', color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle' },
  EXPIRED: { label: 'Expired', color: '#6B7280', bg: '#F3F4F6', icon: 'alert-circle' },
};

const KYC_DOC_ICONS: Record<string, { icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  AADHAAR: { icon: 'card', label: 'Aadhaar' },
  PAN: { icon: 'document-text', label: 'PAN Card' },
  PASSPORT: { icon: 'globe', label: 'Passport' },
  VOTER_ID: { icon: 'people', label: 'Voter ID' },
  POLICE_VERIFICATION: { icon: 'shield-checkmark', label: 'Police Verification' },
  RENTAL_AGREEMENT: { icon: 'document-lock', label: 'Rental Agreement' },
};

const CRM_STAGE_CONFIG: Record<CrmLeadStage, { label: string; color: string; bg: string; order: number }> = {
  INQUIRY: { label: 'Inquiry', color: '#6366F1', bg: '#EEF2FF', order: 1 },
  SITE_VISIT: { label: 'Site Visit', color: '#0891B2', bg: '#CFFAFE', order: 2 },
  NEGOTIATION: { label: 'Negotiation', color: '#D97706', bg: '#FEF3C7', order: 3 },
  AGREEMENT: { label: 'Agreement', color: '#2563EB', bg: '#DBEAFE', order: 4 },
  CLOSED_WON: { label: 'Closed Won', color: '#059669', bg: '#D1FAE5', order: 5 },
  CLOSED_LOST: { label: 'Lost', color: '#DC2626', bg: '#FEE2E2', order: 6 },
};

export default function CPOSScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { hasAnyRole } = usePermissions();
  const isAdmin = hasAnyRole([...ADMIN_PORTAL_ROLES]);

  const [activeTab, setActiveTab] = useState<TabKey>('units');
  const visibleTab: TabKey = !isAdmin && CPOS_ADMIN_TABS.has(activeTab) ? 'units' : activeTab;
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTower, setSelectedTower] = useState<string | null>(null);

  // NOC Modal
  const [nocModalVisible, setNocModalVisible] = useState(false);
  const [nocType, setNocType] = useState<'MOVE_IN' | 'MOVE_OUT'>('MOVE_IN');
  const [nocUnit, setNocUnit] = useState('');
  const [nocDate, setNocDate] = useState('');

  // CRM Lead Modal
  const [crmModalVisible, setCrmModalVisible] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadUnit, setLeadUnit] = useState('');
  const [leadDealType, setLeadDealType] = useState<CrmDealType>('RENTAL');
  const [leadSource, setLeadSource] = useState<CrmLeadSource>('PORTAL');
  const [leadAmount, setLeadAmount] = useState('');
  const [leadNotes, setLeadNotes] = useState('');

  // CRM SMS Modal
  const [smsLead, setSmsLead] = useState<CrmLead | null>(null);
  const [smsMessage, setSmsMessage] = useState('');
  const [smsSending, setSmsSending] = useState(false);

  // CRM Approval Modal
  const [approvalLead, setApprovalLead] = useState<CrmLead | null>(null);
  const [approvalReason, setApprovalReason] = useState('');
  const [approvalComment, setApprovalComment] = useState('');
  const [approvalDecide, setApprovalDecide] = useState<boolean | null>(null);
  const [approvalSaving, setApprovalSaving] = useState(false);

  // Approval queue (admin)
  const [showApprovalQueue, setShowApprovalQueue] = useState(false);

  // CRM Call Log Modal
  const [callLead, setCallLead] = useState<CrmLead | null>(null);
  const [callOutcome, setCallOutcome] = useState<'CONNECTED' | 'MISSED' | 'BUSY'>('CONNECTED');
  const [callDuration, setCallDuration] = useState('5');
  const [callNotes, setCallNotes] = useState('');
  const [callSaving, setCallSaving] = useState(false);

  // CRM Tag, Email & Timeline Modals
  const [tagLead, setTagLead] = useState<CrmLead | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#6366F1');
  const [tagSaving, setTagSaving] = useState(false);

  const [emailLead, setEmailLead] = useState<CrmLead | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);

  const [detailLead, setDetailLead] = useState<CrmLead | null>(null);
  const [detailActivities, setDetailActivities] = useState<Array<{ id: number; activityType: string; note: string; createdBy?: string; createdAt: string }>>([]);
  const [detailDocs, setDetailDocs] = useState<CrmLeadDocument[]>([]);
  const [docUploading, setDocUploading] = useState(false);
  const [detailNote, setDetailNote] = useState('');
  const [detailVisitDate, setDetailVisitDate] = useState('');
  const [detailSaving, setDetailSaving] = useState(false);

  const goHome = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/tabs/feed');
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (nocModalVisible) { setNocModalVisible(false); return true; }
        if (crmModalVisible) { setCrmModalVisible(false); return true; }
        if (smsLead) { setSmsLead(null); return true; }
        if (emailLead) { setEmailLead(null); return true; }
        if (approvalLead) { setApprovalLead(null); return true; }
        if (callLead) { setCallLead(null); return true; }
        if (tagLead) { setTagLead(null); return true; }
        if (detailLead) { setDetailLead(null); return true; }
        goHome();
        return true;
      });
      return () => sub.remove();
    }, [goHome, nocModalVisible, crmModalVisible, smsLead, emailLead, approvalLead, callLead, tagLead, detailLead])
  );

  // ── Data Fetching ─────────────────────────────────────────────

  const { data: properties = [], isLoading: propsLoading, refetch: refetchProps } = useQuery({
    queryKey: ['cposProperties'],
    queryFn: cposService.getMyProperties,
    staleTime: 60_000,
  });

  const { data: directory = [], isLoading: dirLoading, refetch: refetchDir } = useQuery({
    queryKey: ['cposDirectory', selectedTower],
    queryFn: () => cposService.getUnitDirectory(selectedTower || undefined),
    staleTime: 60_000,
  });

  const { data: towers = [], refetch: refetchTowers } = useQuery({
    queryKey: ['cposTowers'],
    queryFn: cposService.getTowerSummaries,
    staleTime: 120_000,
  });

  const { data: nocList = [], isLoading: nocLoading, refetch: refetchNoc } = useQuery({
    queryKey: ['cposNocs'],
    queryFn: cposService.getNocRequests,
    staleTime: 60_000,
  });

  const { data: documents = [], isLoading: docsLoading, refetch: refetchDocs } = useQuery({
    queryKey: ['cposDocuments'],
    queryFn: cposService.getDocuments,
    staleTime: 60_000,
  });

  const { data: aiInsights = [], isLoading: aiLoading, refetch: refetchAI } = useQuery({
    queryKey: ['cposAIInsights'],
    queryFn: cposService.getAIInsights,
    staleTime: 60_000,
  });

  const { data: kycDocs = [], isLoading: kycLoading, refetch: refetchKyc } = useQuery({
    queryKey: ['cposKyc'],
    queryFn: cposService.getTenantKycDocuments,
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const { data: kycSummary, refetch: refetchKycSummary } = useQuery({
    queryKey: ['cposKycSummary'],
    queryFn: cposService.getTenantKycSummary,
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const { data: crmLeads = [], isLoading: crmLoading, refetch: refetchCrm } = useQuery({
    queryKey: ['cposCrm'],
    queryFn: cposService.getCrmLeads,
    staleTime: 30_000,
    enabled: isAdmin,
  });

  const { data: pendingApprovals = [], refetch: refetchApprovals } = useQuery({
    queryKey: ['cposCrmApprovals'],
    queryFn: cposService.getLeadsAwaitingApproval,
    enabled: isAdmin && showApprovalQueue,
  });

  const { data: crmSummary, refetch: refetchCrmSummary } = useQuery({
    queryKey: ['cposCrmSummary'],
    queryFn: cposService.getCrmPipelineSummary,
    staleTime: 30_000,
    enabled: isAdmin,
  });

  const { data: crmTags = [], refetch: refetchTags } = useQuery({
    queryKey: ['cposCrmTags'],
    queryFn: cposService.getCrmTags,
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const { data: crmEmailTemplates = [] } = useQuery<CrmEmailTemplate[]>({
    queryKey: ['cposCrmEmailTemplates'],
    queryFn: cposService.getCrmEmailTemplates,
    staleTime: 120_000,
    enabled: isAdmin,
  });

  const { data: brokerCommissions = [], isLoading: commsLoading, refetch: refetchCommissions } = useQuery({
    queryKey: ['cposCommissions'],
    queryFn: cposService.getBrokerCommissions,
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const { data: leaseAgreements = [], isLoading: leasesLoading, refetch: refetchLeases } = useQuery({
    queryKey: ['cposLeases'],
    queryFn: cposService.getLeaseAgreements,
    staleTime: 60_000,
    enabled: isAdmin,
  });

  // ── Mutations ─────────────────────────────────────────────────

  const nocMutation = useMutation({
    mutationFn: (payload: Partial<MoveInOutNocDto>) => cposService.requestNoc(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cposNocs'] });
      setNocModalVisible(false);
      setNocDate('');
      setNocUnit('');
      Alert.alert('NOC Requested', 'Your Move-in/Move-out NOC application with Goods Lift booking has been sent.');
    },
    onError: (err: any) => Alert.alert('Error', err?.message || 'Could not submit NOC request.'),
  });

  const crmMutation = useMutation({
    mutationFn: () =>
      cposService.createCrmLead({
        name: leadName.trim(),
        phone: leadPhone.trim(),
        unitNumber: leadUnit.trim(),
        dealType: leadDealType,
        source: leadSource,
        askingPrice: leadDealType === 'SALE' ? Number(leadAmount) || undefined : undefined,
        monthlyRent: leadDealType === 'RENTAL' ? Number(leadAmount) || undefined : undefined,
        notes: leadNotes.trim() || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cposCrm'] });
      qc.invalidateQueries({ queryKey: ['cposCrmSummary'] });
      setCrmModalVisible(false);
      resetCrmForm();
      Alert.alert('Lead Created', 'New lead added to your CRM pipeline.');
    },
    onError: (err: any) => Alert.alert('Error', err?.message || 'Could not create lead.'),
  });

  const resetCrmForm = () => {
    setLeadName(''); setLeadPhone(''); setLeadUnit('');
    setLeadDealType('RENTAL'); setLeadSource('PORTAL');
    setLeadAmount(''); setLeadNotes('');
  };

  const handleNocSubmit = () => {
    if (!nocUnit.trim()) { Alert.alert('Required', 'Enter apartment unit.'); return; }
    if (!nocDate.trim()) { Alert.alert('Required', 'Enter scheduled date.'); return; }
    nocMutation.mutate({ unitNumber: nocUnit, type: nocType, scheduledDate: nocDate });
  };

  const handleCrmSubmit = () => {
    if (!leadName.trim()) { Alert.alert('Required', 'Enter lead name.'); return; }
    if (!leadPhone.trim()) { Alert.alert('Required', 'Enter phone number.'); return; }
    if (!leadUnit.trim()) { Alert.alert('Required', 'Enter unit number.'); return; }
    crmMutation.mutate();
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const refreshes: Promise<unknown>[] = [
      refetchProps(), refetchDir(), refetchTowers(), refetchNoc(),
      refetchDocs(), refetchAI(),
    ];
    if (isAdmin) {
      refreshes.push(
        refetchKyc(), refetchKycSummary(), refetchCrm(),
        refetchCrmSummary(), refetchCommissions(), refetchLeases(),
      );
    }
    await Promise.allSettled(refreshes);
    setRefreshing(false);
  }, [isAdmin, refetchProps, refetchDir, refetchTowers, refetchNoc, refetchDocs, refetchAI, refetchKyc, refetchKycSummary, refetchCrm, refetchCrmSummary, refetchCommissions, refetchLeases]);

  // ── Derived Data ──────────────────────────────────────────────

  const portfolioStats = useMemo(() => {
    const totalValue = properties.reduce((sum, p) => {
      const valStr = String(p.estimatedMarketValue || '');
      const num = parseFloat(valStr.replace(/[^\d.]/g, ''));
      return sum + (isNaN(num) ? 0 : num);
    }, 0);
    const avgYield = properties.length
      ? (properties.reduce((sum, p) => {
          const yieldNum = parseFloat(String(p.rentalYield || '0'));
          return sum + (isNaN(yieldNum) ? 0 : yieldNum);
        }, 0) / properties.length).toFixed(1)
      : '0';
    return { count: properties.length, totalValue, avgYield };
  }, [properties]);

  const floorGroups = useMemo(() => {
    const groups: Record<number, FloorPlanUnit[]> = {};
    directory.forEach((u) => {
      if (!groups[u.floor]) groups[u.floor] = [];
      groups[u.floor].push(u);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => Number(b) - Number(a))
      .map(([floor, units]) => ({ floor: Number(floor), units }));
  }, [directory]);

  const kycByTenant = useMemo(() => {
    const map: Record<string, TenantKycDocument[]> = {};
    kycDocs.forEach((d) => {
      const key = `${d.tenantName}|${d.unitNumber}`;
      if (!map[key]) map[key] = [];
      map[key].push(d);
    });
    return Object.entries(map).map(([key, docs]) => {
      const [name, unit] = key.split('|');
      return { name, unit, docs };
    });
  }, [kycDocs]);

  const isLoading =
    (visibleTab === 'units' && propsLoading) ||
    (visibleTab === 'directory' && dirLoading) ||
    (visibleTab === 'noc' && nocLoading) ||
    (visibleTab === 'vault' && docsLoading) ||
    (visibleTab === 'ai' && aiLoading) ||
    (isAdmin && visibleTab === 'kyc' && kycLoading) ||
    (isAdmin && visibleTab === 'crm' && crmLoading) ||
    (isAdmin && visibleTab === 'commissions' && commsLoading) ||
    (isAdmin && visibleTab === 'leases' && leasesLoading);

  const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'units', label: 'My Units', icon: 'home-outline' },
    { key: 'directory', label: 'Floor Plan', icon: 'grid-outline' },
    ...(isAdmin ? [
      { key: 'tenants' as const, label: 'Tenants', icon: 'people-outline' as const },
      { key: 'kyc' as const, label: 'KYC Vault', icon: 'shield-checkmark-outline' as const },
    ] : []),
    { key: 'noc', label: 'NOC', icon: 'document-text-outline' },
    { key: 'vault', label: 'Documents', icon: 'folder-outline' },
    ...(isAdmin ? [
      { key: 'crm' as const, label: 'CRM', icon: 'trending-up-outline' as const },
      { key: 'commissions' as const, label: 'Brokers', icon: 'briefcase-outline' as const },
      { key: 'leases' as const, label: 'Lease Mgr', icon: 'key-outline' as const },
    ] : []),
    { key: 'ai', label: 'AI Advisor', icon: 'sparkles-outline' },
  ];

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity onPress={goHome} style={s.headerBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.headerTitle}>Property & Real Estate OS</Text>
          <Text style={s.headerSub}>{isAdmin ? 'Portfolio, Tenancy, CRM & AI' : 'Units, NOC & Documents'}</Text>
        </View>
        {isAdmin ? (
          <TouchableOpacity style={s.headerBtn} onPress={() => setCrmModalVisible(true)}>
            <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 34 }} />
        )}
      </View>

      {/* ── Portfolio Hero ── */}
      <View style={s.heroCard}>
        <View style={s.heroStatsRow}>
          <View style={s.heroStatItem}>
            <Text style={s.heroStatVal}>{portfolioStats.count}</Text>
            <Text style={s.heroStatLbl}>Owned</Text>
          </View>
          <View style={s.heroStatDivider} />
          <View style={s.heroStatItem}>
            <Text style={s.heroStatVal}>₹{portfolioStats.totalValue.toFixed(1)} Cr</Text>
            <Text style={s.heroStatLbl}>Est. Value</Text>
          </View>
          <View style={s.heroStatDivider} />
          <View style={s.heroStatItem}>
            <Text style={s.heroStatVal}>{portfolioStats.avgYield}%</Text>
            <Text style={s.heroStatLbl}>Avg Yield</Text>
          </View>
          {isAdmin && kycSummary && (
            <>
              <View style={s.heroStatDivider} />
              <View style={s.heroStatItem}>
                <Text style={[s.heroStatVal, { color: kycSummary.pendingKyc > 0 ? '#FBBF24' : '#34D399' }]}>
                  {kycSummary.fullyVerified}/{kycSummary.totalTenants}
                </Text>
                <Text style={s.heroStatLbl}>KYC OK</Text>
              </View>
            </>
          )}
        </View>
      </View>

      {/* ── Tab Bar ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabBar}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[s.tabItem, visibleTab === tab.key && s.tabItemActive]}
            onPress={() => setActiveTab(tab.key)}
            activeOpacity={0.7}
          >
            <Ionicons name={tab.icon} size={14} color={visibleTab === tab.key ? '#FFFFFF' : COLORS.textMuted} />
            <Text style={[s.tabText, visibleTab === tab.key && s.tabTextActive]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Loading ── */}
      {isLoading && !refreshing && (
        <View style={s.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={s.loadingText}>Loading...</Text>
        </View>
      )}

      {/* ════════════════ MY UNITS TAB ════════════════ */}
      {visibleTab === 'units' && !isLoading && (
        <FlatList
          data={properties}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
          renderItem={({ item: p }) => (
            <View style={s.card}>
              <View style={s.cardRow}>
                <View>
                  <Text style={s.unitNum}>{p.unitNumber}</Text>
                  <Text style={s.meta}>{p.tower} • Floor {p.floor}</Text>
                </View>
                <View style={[s.badge, {
                  backgroundColor: p.ownershipType === 'OWNER_OCCUPIED' ? '#D1FAE5' : p.ownershipType === 'RENTED_OUT' ? '#DBEAFE' : '#FEE2E2',
                }]}>
                  <Text style={[s.badgeText, {
                    color: p.ownershipType === 'OWNER_OCCUPIED' ? '#065F46' : p.ownershipType === 'RENTED_OUT' ? '#1E40AF' : '#DC2626',
                  }]}>{p.ownershipType.replace(/_/g, ' ')}</Text>
                </View>
              </View>

              <View style={s.metricsGrid}>
                {[
                  { label: 'CONFIG', value: p.configuration || '—' },
                  { label: 'AREA', value: p.carpetAreaSqFt ? `${p.carpetAreaSqFt} sq.ft` : '—' },
                  { label: 'VALUE', value: p.estimatedMarketValue || '—' },
                  { label: 'YIELD', value: p.rentalYield || '—' },
                ].map((m) => (
                  <View key={m.label} style={s.metricItem}>
                    <Text style={s.metricLabel}>{m.label}</Text>
                    <Text style={s.metricValue}>{m.value}</Text>
                  </View>
                ))}
              </View>

              {Array.isArray(p.parkingSlotsAssigned) && p.parkingSlotsAssigned.length > 0 && (
                <View style={s.parkingRow}>
                  <Ionicons name="car-outline" size={14} color={COLORS.primary} />
                  <Text style={s.parkingText}>
                    Parking: <Text style={{ fontWeight: '800' }}>{p.parkingSlotsAssigned.join(', ')}</Text>
                  </Text>
                </View>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="home-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No Properties</Text>
              <Text style={s.emptySub}>Your owned units will appear here.</Text>
            </View>
          }
        />
      )}

      {/* ════════════════ UNIT DIRECTORY & FLOOR PLAN TAB ════════════════ */}
      {visibleTab === 'directory' && !isLoading && (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
        >
          {/* Tower Cards */}
          <Text style={s.sectionHeader}>Tower Overview</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: SPACING.md }}>
            {towers.map((tw) => {
              const active = selectedTower === tw.tower;
              const occupancy = Math.round((tw.occupiedCount / tw.totalUnits) * 100);
              return (
                <TouchableOpacity
                  key={tw.tower}
                  style={[s.towerCard, active && { borderColor: COLORS.primary, borderWidth: 2 }]}
                  onPress={() => setSelectedTower(active ? null : tw.tower)}
                  activeOpacity={0.7}
                >
                  <View style={s.towerIconBox}>
                    <Ionicons name="business" size={22} color={active ? COLORS.primary : COLORS.textMuted} />
                  </View>
                  <Text style={s.towerName}>{tw.tower}</Text>
                  <Text style={s.towerMeta}>{tw.totalFloors} floors • {tw.totalUnits} units</Text>
                  <View style={s.towerProgressBg}>
                    <View style={[s.towerProgressFill, { width: `${occupancy}%` as any }]} />
                  </View>
                  <View style={s.towerStatsRow}>
                    <Text style={[s.towerStatText, { color: '#059669' }]}>{tw.occupiedCount} occ</Text>
                    <Text style={[s.towerStatText, { color: '#DC2626' }]}>{tw.vacantCount} vac</Text>
                    <Text style={[s.towerStatText, { color: '#2563EB' }]}>{tw.rentedCount} rent</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Floor Plan Grid */}
          <Text style={s.sectionHeader}>
            {selectedTower ? `${selectedTower} Floor Plan` : 'All Units'}
          </Text>
          {floorGroups.map(({ floor, units }) => (
            <View key={floor} style={s.floorRow}>
              <View style={s.floorLabel}>
                <Text style={s.floorLabelText}>F{floor}</Text>
              </View>
              <View style={s.floorUnits}>
                {units.map((u) => {
                  const cfg = UNIT_STATUS_CONFIG[u.status] || UNIT_STATUS_CONFIG.OCCUPIED;
                  return (
                    <TouchableOpacity
                      key={u.id}
                      style={[s.floorUnit, { backgroundColor: cfg.bg, borderColor: cfg.color }]}
                      onPress={() => Alert.alert(
                        u.unitNumber,
                        `${u.configuration} • ${u.carpetAreaSqFt || '—'} sq.ft\n${cfg.label}${u.ownerName ? `\nOwner: ${u.ownerName}` : ''}`
                      )}
                      activeOpacity={0.7}
                    >
                      <Text style={[s.floorUnitText, { color: cfg.color }]}>{u.unitNumber.split('-')[1]}</Text>
                      <View style={[s.floorUnitDot, { backgroundColor: cfg.color }]} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}

          {/* Legend */}
          <View style={s.legendRow}>
            {Object.entries(UNIT_STATUS_CONFIG).map(([key, cfg]) => (
              <View key={key} style={s.legendItem}>
                <View style={[s.legendDot, { backgroundColor: cfg.color }]} />
                <Text style={s.legendText}>{cfg.label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ════════════════ TENANTS TAB ════════════════ */}
      {isAdmin && visibleTab === 'tenants' && !isLoading && (
        <FlatList
          data={properties.filter((p) => p.currentTenant)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
          renderItem={({ item: p }) => {
            const t = p.currentTenant!;
            return (
              <View style={s.card}>
                <View style={s.cardRow}>
                  <View>
                    <Text style={s.tenantUnit}>Flat {p.unitNumber} ({p.tower})</Text>
                    <Text style={s.tenantName}>{t.name}</Text>
                  </View>
                  {t.policeVerificationDone && (
                    <View style={[s.badge, { backgroundColor: '#D1FAE5' }]}>
                      <Ionicons name="shield-checkmark" size={10} color="#059669" />
                      <Text style={[s.badgeText, { color: '#065F46' }]}>Verified</Text>
                    </View>
                  )}
                </View>

                <View style={s.tenantFinBox}>
                  <View>
                    <Text style={s.finLabel}>MONTHLY RENT</Text>
                    <Text style={s.finValue}>₹{t.monthlyRent.toLocaleString()}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.finLabel}>DEPOSIT</Text>
                    <Text style={s.finValue}>₹{t.depositAmount.toLocaleString()}</Text>
                  </View>
                </View>

                <View style={s.leaseRow}>
                  <Ionicons name="calendar-outline" size={14} color={COLORS.textMuted} />
                  <Text style={s.meta}>Lease: {t.leaseStartDate} to {t.leaseEndDate}</Text>
                </View>

                <View style={s.tenantActions}>
                  <TouchableOpacity
                    style={s.tenantActionBtn}
                    onPress={() => Alert.alert('Contact', `Calling ${t.phone}...`)}
                  >
                    <Ionicons name="call-outline" size={14} color={COLORS.primary} />
                    <Text style={[s.tenantActionText, { color: COLORS.primary }]}>Call</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.tenantActionBtn}
                    onPress={() => Alert.alert('Receipt', 'Generating rent receipt PDF...')}
                  >
                    <Ionicons name="receipt-outline" size={14} color="#059669" />
                    <Text style={[s.tenantActionText, { color: '#059669' }]}>Receipt</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.tenantActionBtn}
                    onPress={() => setActiveTab('kyc')}
                  >
                    <Ionicons name="shield-checkmark-outline" size={14} color="#7C3AED" />
                    <Text style={[s.tenantActionText, { color: '#7C3AED' }]}>KYC</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="people-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No Tenants</Text>
              <Text style={s.emptySub}>Your rented-out units with active tenants will appear here.</Text>
            </View>
          }
        />
      )}

      {/* ════════════════ KYC VAULT TAB ════════════════ */}
      {isAdmin && visibleTab === 'kyc' && !isLoading && (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
        >
          {/* KYC Summary */}
          {kycSummary && (
            <View style={s.kycStatsBar}>
              {[
                { label: 'Total', value: kycSummary.totalTenants, color: COLORS.primary },
                { label: 'Verified', value: kycSummary.fullyVerified, color: '#059669' },
                { label: 'Pending', value: kycSummary.pendingKyc, color: '#D97706' },
                { label: 'Expired', value: kycSummary.expiredDocs, color: '#DC2626' },
              ].map((st) => (
                <View key={st.label} style={s.kycStatItem}>
                  <Text style={[s.kycStatValue, { color: st.color }]}>{st.value}</Text>
                  <Text style={s.kycStatLabel}>{st.label}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={s.sectionHeader}>Tenant KYC Documents</Text>

          {kycByTenant.map(({ name, unit, docs }) => {
            const allVerified = docs.every((d) => d.status === 'VERIFIED');
            return (
              <View key={`${name}-${unit}`} style={s.kycTenantCard}>
                <View style={s.cardRow}>
                  <View>
                    <Text style={s.cardTitle}>{name}</Text>
                    <Text style={s.meta}>Unit {unit}</Text>
                  </View>
                  <View style={[s.badge, { backgroundColor: allVerified ? '#D1FAE5' : '#FEF3C7' }]}>
                    <Ionicons name={allVerified ? 'checkmark-circle' : 'time'} size={10} color={allVerified ? '#059669' : '#D97706'} />
                    <Text style={[s.badgeText, { color: allVerified ? '#059669' : '#D97706' }]}>
                      {allVerified ? 'Fully Verified' : 'Pending'}
                    </Text>
                  </View>
                </View>

                <View style={s.kycDocList}>
                  {docs.map((doc) => {
                    const dCfg = KYC_STATUS_CONFIG[doc.status];
                    const dIcon = KYC_DOC_ICONS[doc.docType] || { icon: 'document', label: doc.docType };
                    return (
                      <View key={doc.id} style={s.kycDocRow}>
                        <View style={[s.kycDocIconBox, { backgroundColor: dCfg.bg }]}>
                          <Ionicons name={dIcon.icon} size={16} color={dCfg.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={s.kycDocName}>{dIcon.label}</Text>
                          {doc.documentNumber && <Text style={s.kycDocNum}>{doc.documentNumber}</Text>}
                          {doc.expiryDate && (
                            <Text style={s.kycDocExpiry}>Expires: {doc.expiryDate}</Text>
                          )}
                        </View>
                        <View style={[s.kycStatusPill, { backgroundColor: dCfg.bg }]}>
                          <Ionicons name={dCfg.icon} size={10} color={dCfg.color} />
                          <Text style={[s.kycStatusText, { color: dCfg.color }]}>{dCfg.label}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}

          {kycByTenant.length === 0 && (
            <View style={s.emptyState}>
              <Ionicons name="shield-checkmark-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No KYC Records</Text>
              <Text style={s.emptySub}>Tenant KYC documents will appear here once uploaded.</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* ════════════════ NOC TAB ════════════════ */}
      {visibleTab === 'noc' && !isLoading && (
        <FlatList
          data={nocList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
          ListHeaderComponent={
            <View style={[s.cardRow, { marginBottom: SPACING.sm }]}>
              <View>
                <Text style={s.sectionHeader}>Move-In/Out NOC</Text>
                <Text style={s.sectionSub}>Security clearance & freight lift booking</Text>
              </View>
              <TouchableOpacity style={s.addBtn} onPress={() => setNocModalVisible(true)}>
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={s.addBtnText}>Request</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item: noc }) => (
            <View style={s.card}>
              <View style={s.cardRow}>
                <View style={[s.badge, { backgroundColor: '#EEF2FF' }]}>
                  <Text style={[s.badgeText, { color: COLORS.primary }]}>{noc.type.replace(/_/g, ' ')}</Text>
                </View>
                <View style={[s.badge, {
                  backgroundColor: noc.status === 'APPROVED' || noc.status === 'COMPLETED' ? '#D1FAE5' : '#FEF3C7',
                }]}>
                  <Text style={[s.badgeText, {
                    color: noc.status === 'APPROVED' || noc.status === 'COMPLETED' ? '#065F46' : '#92400E',
                  }]}>{noc.status}</Text>
                </View>
              </View>
              <Text style={s.cardTitle}>Unit {noc.unitNumber} • {noc.residentName}</Text>
              <Text style={s.meta}>Scheduled: {noc.scheduledDate} ({noc.timeSlot})</Text>
              <View style={[s.cardRow, { marginTop: SPACING.sm, gap: 16 }]}>
                <View style={s.checkItem}>
                  <Ionicons name={noc.securityDepositCleared ? 'checkmark-circle' : 'time'} size={14} color={noc.securityDepositCleared ? '#059669' : '#D97706'} />
                  <Text style={s.checkText}>Deposit</Text>
                </View>
                <View style={s.checkItem}>
                  <Ionicons name={noc.liftBookingConfirmed ? 'checkmark-circle' : 'time'} size={14} color={noc.liftBookingConfirmed ? '#059669' : '#D97706'} />
                  <Text style={s.checkText}>Lift Booked</Text>
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="document-text-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No NOC Requests</Text>
              <Text style={s.emptySub}>Tap "Request" to apply for a move-in/out NOC.</Text>
            </View>
          }
        />
      )}

      {/* ════════════════ DOCUMENTS TAB ════════════════ */}
      {visibleTab === 'vault' && !isLoading && (
        <FlatList
          data={documents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
          ListHeaderComponent={
            <View style={{ marginBottom: SPACING.sm }}>
              <Text style={s.sectionHeader}>Flat Legal & Tax Vault</Text>
              <Text style={s.sectionSub}>Encrypted storage for deeds, tax receipts & agreements</Text>
            </View>
          }
          renderItem={({ item: doc }) => (
            <TouchableOpacity
              style={s.docCard}
              onPress={() => Alert.alert('Opening', doc.title)}
              activeOpacity={0.7}
            >
              <View style={s.docIconBox}>
                <Ionicons name="document-lock" size={22} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.docTitle} numberOfLines={2}>{doc.title}</Text>
                <Text style={s.meta}>{doc.category} • {doc.fileSize} • {doc.lastUpdated}</Text>
              </View>
              <Ionicons name="eye-outline" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="folder-outline" size={48} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No Documents</Text>
              <Text style={s.emptySub}>Upload sale deeds, lease agreements and tax receipts.</Text>
            </View>
          }
        />
      )}

      {/* ════════════════ CRM PIPELINE TAB ════════════════ */}
      {isAdmin && visibleTab === 'crm' && !isLoading && (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
        >
          {/* Pipeline Summary */}
          {crmSummary && (
            <View style={s.crmSummaryCard}>
              <View style={s.cardRow}>
                <View>
                  <Text style={s.cardTitle}>Sales/Rental Pipeline</Text>
                  <Text style={s.meta}>{crmSummary.totalLeads} total leads</Text>
                </View>
                <TouchableOpacity style={s.addBtn} onPress={() => setCrmModalVisible(true)}>
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={s.addBtnText}>Add Lead</Text>
                </TouchableOpacity>
              </View>

              {/* Pipeline Funnel */}
              <View style={s.funnelRow}>
                {(['INQUIRY', 'SITE_VISIT', 'NEGOTIATION', 'AGREEMENT', 'CLOSED_WON'] as CrmLeadStage[]).map((stage) => {
                  const cfg = CRM_STAGE_CONFIG[stage];
                  const count = stage === 'INQUIRY' ? crmSummary.inquiry
                    : stage === 'SITE_VISIT' ? crmSummary.siteVisit
                    : stage === 'NEGOTIATION' ? crmSummary.negotiation
                    : stage === 'AGREEMENT' ? crmSummary.agreement
                    : crmSummary.closedWon;
                  return (
                    <View key={stage} style={s.funnelItem}>
                      <View style={[s.funnelCount, { backgroundColor: cfg.bg }]}>
                        <Text style={[s.funnelCountText, { color: cfg.color }]}>{count}</Text>
                      </View>
                      <Text style={s.funnelLabel}>{cfg.label}</Text>
                    </View>
                  );
                })}
              </View>

              {crmSummary.totalPipelineValue > 0 && (
                <View style={s.pipelineValueBox}>
                  <View>
                    <Text style={s.pipelineValueLabel}>Pipeline Value</Text>
                    <Text style={s.pipelineValueText}>
                      ₹{(crmSummary.totalPipelineValue / 100000).toFixed(1)}L
                    </Text>
                  </View>
                  {crmSummary.weightedPipelineValue != null && (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.pipelineValueLabel}>Weighted Forecast</Text>
                      <Text style={s.pipelineValueText}>
                        ₹{(crmSummary.weightedPipelineValue / 100000).toFixed(1)}L
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Lead Cards */}
          <Text style={[s.sectionHeader, { marginTop: SPACING.md }]}>Active Leads</Text>
          {crmLeads
            .filter((l) => l.stage !== 'CLOSED_WON' && l.stage !== 'CLOSED_LOST')
            .map((lead) => {
              const scfg = CRM_STAGE_CONFIG[lead.stage];
              return (
                <View key={lead.id} style={[s.card, { borderLeftWidth: 3, borderLeftColor: scfg.color, marginBottom: SPACING.sm }]}>
                  <View style={s.cardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardTitle}>{lead.name}</Text>
                      <Text style={s.meta}>
                        {lead.unitNumber} • {lead.dealType} • {lead.source}
                      </Text>
                    </View>
                    <View style={[s.badge, { backgroundColor: scfg.bg }]}>
                      <Text style={[s.badgeText, { color: scfg.color }]}>{scfg.label}</Text>
                    </View>
                  </View>

                  <View style={s.leadDetailsRow}>
                    {lead.dealType === 'SALE' && lead.askingPrice && (
                      <View style={s.leadDetail}>
                        <Text style={s.finLabel}>ASKING</Text>
                        <Text style={s.finValue}>₹{(lead.askingPrice / 100000).toFixed(1)}L</Text>
                      </View>
                    )}
                    {lead.dealType === 'SALE' && lead.offeredPrice && (
                      <View style={s.leadDetail}>
                        <Text style={s.finLabel}>OFFERED</Text>
                        <Text style={s.finValue}>₹{(lead.offeredPrice / 100000).toFixed(1)}L</Text>
                      </View>
                    )}
                    {lead.dealType === 'RENTAL' && lead.monthlyRent && (
                      <View style={s.leadDetail}>
                        <Text style={s.finLabel}>RENT</Text>
                        <Text style={s.finValue}>₹{lead.monthlyRent.toLocaleString()}/mo</Text>
                      </View>
                    )}
                    {lead.nextFollowUp && (
                      <View style={s.leadDetail}>
                        <Text style={s.finLabel}>FOLLOW UP</Text>
                        <Text style={s.finValue}>{lead.nextFollowUp}</Text>
                      </View>
                    )}
                  </View>

                  {lead.notes && <Text style={s.leadNotes} numberOfLines={2}>{lead.notes}</Text>}

                  {/* Tags */}
                  {lead.tags && lead.tags.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: SPACING.xs }}>
                      {lead.tags.map(tag => (
                        <View key={tag.id} style={[s.tagChip, { backgroundColor: tag.color + '22', borderColor: tag.color }]}>
                          <Text style={[s.tagChipText, { color: tag.color }]}>{tag.name}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Approval badge */}
                  {lead.approvalStatus === 'PENDING_APPROVAL' && (
                    <View style={s.approvalBadge}>
                      <Ionicons name="time-outline" size={11} color="#D97706" />
                      <Text style={s.approvalBadgeText}>Pending Approval</Text>
                    </View>
                  )}
                  {lead.approvalStatus === 'REJECTED' && (
                    <View style={[s.approvalBadge, { backgroundColor: '#FEE2E2' }]}>
                      <Ionicons name="close-circle-outline" size={11} color="#DC2626" />
                      <Text style={[s.approvalBadgeText, { color: '#DC2626' }]}>
                        Rejected{lead.approvalComment ? `: ${lead.approvalComment}` : ''}
                      </Text>
                    </View>
                  )}

                  <View style={[s.cardRow, { marginTop: SPACING.sm, gap: 8 }]}>
                    <TouchableOpacity
                      style={s.tenantActionBtn}
                      onPress={() => { setCallLead(lead); setCallOutcome('CONNECTED'); setCallDuration('5'); setCallNotes(''); }}
                    >
                      <Ionicons name="call-outline" size={13} color={COLORS.primary} />
                      <Text style={[s.tenantActionText, { color: COLORS.primary }]}>Log Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.tenantActionBtn}
                      onPress={async () => {
                        setDetailLead(lead);
                        setDetailNote('');
                        setDetailVisitDate('');
                        setDetailDocs([]);
                        const [d, docs] = await Promise.all([
                          cposService.getLeadDetail(lead.id).catch(() => null),
                          cposService.getLeadDocuments(lead.id).catch(() => []),
                        ]);
                        setDetailActivities(d?.activities ?? []);
                        setDetailDocs(docs);
                      }}
                    >
                      <Ionicons name="time-outline" size={13} color="#0F766E" />
                      <Text style={[s.tenantActionText, { color: '#0F766E' }]}>Timeline</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.tenantActionBtn}
                      onPress={() => { setTagLead(lead); setNewTagName(''); }}
                    >
                      <Ionicons name="pricetag-outline" size={13} color="#7C3AED" />
                      <Text style={[s.tenantActionText, { color: '#7C3AED' }]}>Tag</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.tenantActionBtn}
                      onPress={() => {
                        setEmailLead(lead);
                        setEmailTo(lead.email || '');
                        setEmailSubject(`Regarding ${lead.unitNumber || 'Property'} Inquiry`);
                        setEmailBody('');
                      }}
                    >
                      <Ionicons name="mail-outline" size={13} color="#0284C7" />
                      <Text style={[s.tenantActionText, { color: '#0284C7' }]}>Email</Text>
                    </TouchableOpacity>
                    {lead.phone ? (
                      <TouchableOpacity
                        style={s.tenantActionBtn}
                        onPress={() => { setSmsLead(lead); setSmsMessage(''); }}
                      >
                        <Ionicons name="chatbubble-outline" size={13} color="#6366F1" />
                        <Text style={[s.tenantActionText, { color: '#6366F1' }]}>SMS</Text>
                      </TouchableOpacity>
                    ) : null}
                    {(lead.stage === 'INQUIRY' || lead.stage === 'SITE_VISIT' || lead.stage === 'NEGOTIATION') &&
                      (!lead.approvalStatus || lead.approvalStatus === 'REJECTED') && (
                      <TouchableOpacity
                        style={s.tenantActionBtn}
                        onPress={() => { setApprovalLead(lead); setApprovalReason(''); setApprovalDecide(null); }}
                      >
                        <Ionicons name="checkmark-circle-outline" size={13} color="#D97706" />
                        <Text style={[s.tenantActionText, { color: '#D97706' }]}>Approval</Text>
                      </TouchableOpacity>
                    )}
                    {lead.stage !== 'CLOSED_WON' && lead.stage !== 'CLOSED_LOST' && (
                      <TouchableOpacity
                        style={s.tenantActionBtn}
                        onPress={() => {
                          // The server keeps agreement inside negotiation, so negotiation advances straight to closed.
                          const stages: CrmLeadStage[] = ['INQUIRY', 'SITE_VISIT', 'NEGOTIATION', 'CLOSED_WON'];
                          const idx = Math.max(stages.indexOf(lead.stage === 'AGREEMENT' ? 'NEGOTIATION' : lead.stage), 0);
                          const next = stages[Math.min(idx + 1, stages.length - 1)];
                          Alert.alert('Move Stage', `Advance to "${CRM_STAGE_CONFIG[next].label}"?`, [
                            { text: 'Cancel' },
                            {
                              text: 'Move',
                              onPress: () => cposService.updateCrmLeadStage(lead.id, next)
                                .then(() => { refetchCrm(); refetchCrmSummary(); })
                                .catch((e: any) => Alert.alert('Not moved', e?.message || 'Please try again.')),
                            },
                          ]);
                        }}
                      >
                        <Ionicons name="arrow-forward" size={13} color="#059669" />
                        <Text style={[s.tenantActionText, { color: '#059669' }]}>Advance</Text>
                      </TouchableOpacity>
                    )}
                    {lead.stage !== 'CLOSED_WON' && lead.stage !== 'CLOSED_LOST' && (
                      <TouchableOpacity
                        style={s.tenantActionBtn}
                        onPress={() => Alert.alert('Mark lost', `Mark ${lead.name} as lost? You can reopen it later.`, [
                          { text: 'Cancel' },
                          {
                            text: 'Mark lost',
                            style: 'destructive',
                            onPress: () => cposService.updateCrmLeadStage(lead.id, 'CLOSED_LOST')
                              .then(() => { refetchCrm(); refetchCrmSummary(); })
                              .catch((e: any) => Alert.alert('Not updated', e?.message || 'Please try again.')),
                          },
                        ])}
                      >
                        <Ionicons name="close-circle-outline" size={13} color="#DC2626" />
                        <Text style={[s.tenantActionText, { color: '#DC2626' }]}>Lost</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}

          {/* Closed Deals */}
          {crmLeads.filter((l) => l.stage === 'CLOSED_WON' || l.stage === 'CLOSED_LOST').length > 0 && (
            <>
              <Text style={[s.sectionHeader, { marginTop: SPACING.md }]}>Closed Deals</Text>
              {crmLeads
                .filter((l) => l.stage === 'CLOSED_WON' || l.stage === 'CLOSED_LOST')
                .map((lead) => {
                  const scfg = CRM_STAGE_CONFIG[lead.stage];
                  return (
                    <View key={lead.id} style={[s.card, { opacity: 0.8, marginBottom: SPACING.sm }]}>
                      <View style={s.cardRow}>
                        <Text style={s.cardTitle}>{lead.name}</Text>
                        <View style={[s.badge, { backgroundColor: scfg.bg }]}>
                          <Text style={[s.badgeText, { color: scfg.color }]}>{scfg.label}</Text>
                        </View>
                      </View>
                      <Text style={s.meta}>
                        {lead.unitNumber} • {lead.dealType} • {lead.monthlyRent ? `₹${lead.monthlyRent.toLocaleString()}/mo` : ''}
                      </Text>
                    </View>
                  );
                })}
            </>
          )}

          {/* Approval Queue (admin) */}
          <TouchableOpacity
            style={[s.approvalQueueToggle, showApprovalQueue && { borderColor: '#D97706' }]}
            onPress={() => setShowApprovalQueue(v => !v)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="shield-checkmark-outline" size={15} color="#D97706" />
              <Text style={s.approvalQueueToggleText}>Approval Queue</Text>
              {pendingApprovals.length > 0 && (
                <View style={s.approvalCountBadge}>
                  <Text style={s.approvalCountText}>{pendingApprovals.length}</Text>
                </View>
              )}
            </View>
            <Ionicons name={showApprovalQueue ? 'chevron-up' : 'chevron-down'} size={14} color="#D97706" />
          </TouchableOpacity>

          {showApprovalQueue && pendingApprovals.map(lead => (
            <View key={lead.id} style={[s.card, { borderLeftWidth: 3, borderLeftColor: '#D97706', marginBottom: SPACING.sm }]}>
              <View style={s.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{lead.name}</Text>
                  <Text style={s.meta}>{lead.phone} · {lead.unitNumber}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[s.badgeText, { color: '#D97706' }]}>Pending</Text>
                </View>
              </View>
              {lead.approvalReason ? (
                <Text style={[s.leadNotes, { marginTop: 4 }]}>Reason: {lead.approvalReason}</Text>
              ) : null}
              <View style={[s.cardRow, { marginTop: SPACING.sm, gap: 8 }]}>
                <TouchableOpacity
                  style={[s.tenantActionBtn, { backgroundColor: '#D1FAE5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }]}
                  onPress={() => {
                    Alert.alert('Approve', `Approve ${lead.name}?`, [
                      { text: 'Cancel' },
                      { text: 'Approve', onPress: () =>
                        cposService.approveOrRejectLead(lead.id, true)
                          .then(() => { refetchApprovals(); refetchCrm(); })
                          .catch(() => Alert.alert('Error', 'Could not approve lead.'))
                      },
                    ]);
                  }}
                >
                  <Ionicons name="checkmark" size={13} color="#059669" />
                  <Text style={[s.tenantActionText, { color: '#059669' }]}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.tenantActionBtn, { backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }]}
                  onPress={() => { setApprovalLead(lead); setApprovalDecide(false); setApprovalComment(''); }}
                >
                  <Ionicons name="close" size={13} color="#DC2626" />
                  <Text style={[s.tenantActionText, { color: '#DC2626' }]}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ════════════════ BROKER COMMISSIONS TAB ════════════════ */}
      {isAdmin && visibleTab === 'commissions' && !isLoading && (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
        >
          <View style={s.crmSummaryCard}>
            <Text style={s.cardTitle}>Broker Commission Payouts</Text>
            <Text style={s.meta}>Direct real estate broker & channel partner settlement tracking</Text>
            <View style={[s.cardRow, { marginTop: 12 }]}>
              <View>
                <Text style={s.meta}>TOTAL EARNED</Text>
                <Text style={[s.cardTitle, { color: COLORS.primary }]}>
                  ₹{(brokerCommissions.reduce((a, c) => a + (c.commissionAmount || 0), 0) / 100000).toFixed(2)} L
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.meta}>APPROVED</Text>
                <Text style={[s.cardTitle, { color: '#059669' }]}>
                  ₹{(brokerCommissions.filter(c => c.status === 'APPROVED' || c.status === 'PAID').reduce((a, c) => a + (c.commissionAmount || 0), 0) / 100000).toFixed(2)} L
                </Text>
              </View>
            </View>
          </View>

          <Text style={s.sectionHeader}>Commission Records ({brokerCommissions.length})</Text>

          {brokerCommissions.length === 0 ? (
            <View style={s.emptyState}>
              <Ionicons name="briefcase-outline" size={44} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No Broker Commissions</Text>
              <Text style={s.emptySub}>Broker deal commissions will appear here upon closing.</Text>
            </View>
          ) : (
            brokerCommissions.map((c) => (
              <View key={c.id} style={s.card}>
                <View style={s.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>{c.brokerName}</Text>
                    <Text style={s.meta}>Unit {c.unitNumber} • Lead: {c.leadName}</Text>
                  </View>
                  <View style={[s.badge, { backgroundColor: c.status === 'APPROVED' ? '#D1FAE5' : '#FEF3C7' }]}>
                    <Text style={[s.badgeText, { color: c.status === 'APPROVED' ? '#059669' : '#D97706' }]}>
                      {c.status.replace(/_/g, ' ')}
                    </Text>
                  </View>
                </View>

                <View style={[s.cardRow, { marginTop: 8, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 }]}>
                  <View>
                    <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '700' }}>DEAL VALUE</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text }}>{c.dealValue}</Text>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '700' }}>RATE</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary }}>{c.commissionPercentage}%</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '700' }}>PAYOUT</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#059669' }}>
                      ₹{c.commissionAmount.toLocaleString()}
                    </Text>
                  </View>
                </View>

                {c.invoiceNumber && (
                  <View style={[s.cardRow, { marginTop: 4 }]}>
                    <Text style={{ fontSize: 11, color: COLORS.textMuted }}>Invoice: {c.invoiceNumber}</Text>
                    {c.paidDate && <Text style={{ fontSize: 11, color: '#059669' }}>Paid on {c.paidDate}</Text>}
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* ════════════════ LEASE MANAGEMENT TAB ════════════════ */}
      {isAdmin && visibleTab === 'leases' && !isLoading && (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
        >
          <View style={s.crmSummaryCard}>
            <Text style={s.cardTitle}>Lease Agreements &amp; Renewals</Text>
            <Text style={s.meta}>Automated renewal tracking, police verification &amp; digital agreements</Text>
            <View style={[s.cardRow, { marginTop: 12 }]}>
              <View>
                <Text style={s.meta}>ACTIVE LEASES</Text>
                <Text style={[s.cardTitle, { color: '#059669' }]}>{leaseAgreements.length}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.meta}>EXPIRING SOON (&lt;60d)</Text>
                <Text style={[s.cardTitle, { color: '#D97706' }]}>
                  {leaseAgreements.filter(l => l.daysToExpiry < 60).length}
                </Text>
              </View>
            </View>
          </View>

          <Text style={s.sectionHeader}>Active Leases ({leaseAgreements.length})</Text>

          {leaseAgreements.length === 0 ? (
            <View style={s.emptyState}>
              <Ionicons name="key-outline" size={44} color={COLORS.textMuted} />
              <Text style={s.emptyTitle}>No Leases Found</Text>
              <Text style={s.emptySub}>Tenant rental agreements will show here.</Text>
            </View>
          ) : (
            leaseAgreements.map((lease) => {
              const isUrgent = lease.daysToExpiry < 60;
              return (
                <View key={lease.id} style={s.card}>
                  <View style={s.cardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardTitle}>Unit {lease.unitNumber} • {lease.tenantName}</Text>
                      <Text style={s.meta}>{lease.tenantPhone}</Text>
                    </View>
                    <View style={[s.badge, { backgroundColor: isUrgent ? '#FEF3C7' : '#D1FAE5' }]}>
                      <Text style={[s.badgeText, { color: isUrgent ? '#D97706' : '#059669' }]}>
                        {Number.isFinite(lease.daysToExpiry) ? (lease.daysToExpiry < 0 ? 'Expired' : `${lease.daysToExpiry} Days Left`) : 'No end date'}
                      </Text>
                    </View>
                  </View>

                  <View style={[s.cardRow, { marginTop: 8, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 }]}>
                    <View>
                      <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '700' }}>MONTHLY RENT</Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text }}>
                        {lease.monthlyRent ? `₹${lease.monthlyRent.toLocaleString()}` : 'Not set'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 10, color: COLORS.textMuted, fontWeight: '700' }}>SECURITY DEPOSIT</Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary }}>
                        {lease.depositAmount ? `₹${lease.depositAmount.toLocaleString()}` : 'Not set'}
                      </Text>
                    </View>
                  </View>

                  <View style={[s.cardRow, { marginTop: 6 }]}>
                    <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                      Term: {lease.startDate} to {lease.endDate}
                    </Text>
                    {lease.policeVerification && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Ionicons name="shield-checkmark" size={12} color="#059669" />
                        <Text style={{ fontSize: 10, color: '#059669', fontWeight: '700' }}>Police Verified</Text>
                      </View>
                    )}
                  </View>

                  <View style={[s.cardRow, { marginTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 8 }]}>
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      disabled={!lease.tenantPhone}
                      onPress={() => Linking.openURL(
                        `sms:${lease.tenantPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(
                          `Hello ${lease.tenantName}, your lease for ${lease.unitNumber} ends on ${lease.endDate || 'soon'}. Please contact the society office about renewal.`)}`,
                      ).catch(() => Alert.alert('Messages unavailable', 'Could not open the messaging app.'))}
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={14} color={COLORS.primary} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.primary }}>Remind by SMS</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                      onPress={() => Alert.alert('Renew lease', `Extend ${lease.tenantName}'s lease by 11 months?`, [
                        { text: 'Cancel' },
                        {
                          text: 'Renew',
                          onPress: () => cposService.renewLease(lease.id, 11)
                            .then(() => refetchLeases())
                            .catch((e: any) => Alert.alert('Not renewed', e?.response?.data?.message || e?.message || 'Please try again.')),
                        },
                      ])}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#4F46E5' }}>Renew 11 months</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ════════════════ AI ADVISOR TAB ════════════════ */}
      {visibleTab === 'ai' && !isLoading && (
        <FlatList
          data={aiInsights}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
          ListHeaderComponent={
            <View style={[s.cardRow, { marginBottom: SPACING.sm }]}>
              <View style={s.aiHeaderIcon}>
                <Ionicons name="sparkles" size={18} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionHeader}>AI Property Valuation & Rental Yield</Text>
                <Text style={s.sectionSub}>ML-powered insights for your portfolio</Text>
              </View>
            </View>
          }
          renderItem={({ item: ai }) => {
            const typeColor = ai.type === 'YIELD' ? '#059669' : ai.type === 'VALUE' ? '#2563EB' : ai.type === 'LEASE' ? '#D97706' : '#7C3AED';
            const typeBg = ai.type === 'YIELD' ? '#D1FAE5' : ai.type === 'VALUE' ? '#DBEAFE' : ai.type === 'LEASE' ? '#FEF3C7' : '#EDE9FE';
            return (
              <View style={[s.card, { borderWidth: 1.5, borderColor: '#C7D2FE' }]}>
                <View style={s.cardRow}>
                  <View style={[s.badge, { backgroundColor: typeBg }]}>
                    <Text style={[s.badgeText, { color: typeColor }]}>{ai.type}</Text>
                  </View>
                  <Text style={[s.aiConfidence, { color: '#059669' }]}>
                    {ai.confidenceScore}% confidence
                  </Text>
                </View>
                <Text style={[s.cardTitle, { marginTop: SPACING.xs }]}>{ai.title}</Text>
                <Text style={s.aiInsight}>{ai.insight}</Text>
                <View style={s.aiRecBox}>
                  <Text style={s.aiRecLabel}>AI RECOMMENDATION</Text>
                  <Text style={s.aiRecText}>{ai.recommendation}</Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <Ionicons name="sparkles-outline" size={48} color="#7C3AED" />
              <Text style={s.emptyTitle}>No Insights Yet</Text>
              <Text style={s.emptySub}>AI analysis will generate portfolio insights automatically.</Text>
            </View>
          }
        />
      )}

      {/* ── NOC Request Modal ── */}
      <Modal visible={nocModalVisible} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Request Moving NOC</Text>
              <TouchableOpacity onPress={() => setNocModalVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={s.fieldLabel}>Movement Type</Text>
            <View style={s.choiceRow}>
              {(['MOVE_IN', 'MOVE_OUT'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[s.choiceChip, nocType === t && s.choiceChipActive]}
                  onPress={() => setNocType(t)}
                >
                  <Text style={[s.choiceChipText, nocType === t && s.choiceChipTextActive]}>
                    {t.replace(/_/g, ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.fieldLabel}>Apartment Unit *</Text>
            <TextInput style={s.fieldInput} value={nocUnit} onChangeText={setNocUnit} placeholder="e.g. A-1204" placeholderTextColor={COLORS.textMuted} />

            <Text style={s.fieldLabel}>Scheduled Date *</Text>
            <TextInput style={s.fieldInput} value={nocDate} onChangeText={setNocDate} placeholder="e.g. 15 Nov 2026 (10 AM)" placeholderTextColor={COLORS.textMuted} />

            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setNocModalVisible(false)} disabled={nocMutation.isPending}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.confirmBtn, nocMutation.isPending && { opacity: 0.6 }]} onPress={handleNocSubmit} disabled={nocMutation.isPending}>
                {nocMutation.isPending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.confirmBtnText}>Submit</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── CRM Lead Modal ── */}
      <Modal visible={crmModalVisible} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalCard, { maxHeight: '85%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>Add Lead</Text>
                <TouchableOpacity onPress={() => { setCrmModalVisible(false); resetCrmForm(); }}>
                  <Ionicons name="close" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={s.fieldLabel}>Name *</Text>
              <TextInput style={s.fieldInput} value={leadName} onChangeText={setLeadName} placeholder="Lead name" placeholderTextColor={COLORS.textMuted} />

              <Text style={s.fieldLabel}>Phone *</Text>
              <TextInput style={s.fieldInput} value={leadPhone} onChangeText={setLeadPhone} placeholder="+91 98765 43210" placeholderTextColor={COLORS.textMuted} keyboardType="phone-pad" />

              <Text style={s.fieldLabel}>Unit *</Text>
              <TextInput style={s.fieldInput} value={leadUnit} onChangeText={setLeadUnit} placeholder="e.g. A-201" placeholderTextColor={COLORS.textMuted} />

              <Text style={s.fieldLabel}>Deal Type</Text>
              <View style={s.choiceRow}>
                {(['RENTAL', 'SALE'] as CrmDealType[]).map((dt) => (
                  <TouchableOpacity key={dt} style={[s.choiceChip, leadDealType === dt && s.choiceChipActive]} onPress={() => setLeadDealType(dt)}>
                    <Text style={[s.choiceChipText, leadDealType === dt && s.choiceChipTextActive]}>{dt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.fieldLabel}>Source</Text>
              <View style={[s.choiceRow, { flexWrap: 'wrap' }]}>
                {(['PORTAL', 'REFERRAL', 'WALK_IN', 'BROKER', 'SOCIAL_MEDIA'] as CrmLeadSource[]).map((src) => (
                  <TouchableOpacity key={src} style={[s.choiceChip, leadSource === src && s.choiceChipActive, { minWidth: 70 }]} onPress={() => setLeadSource(src)}>
                    <Text style={[s.choiceChipText, leadSource === src && s.choiceChipTextActive]}>{src.replace(/_/g, ' ')}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.fieldLabel}>{leadDealType === 'SALE' ? 'Asking Price (₹)' : 'Monthly Rent (₹)'}</Text>
              <TextInput style={s.fieldInput} value={leadAmount} onChangeText={setLeadAmount} placeholder={leadDealType === 'SALE' ? '17500000' : '35000'} placeholderTextColor={COLORS.textMuted} keyboardType="numeric" />

              <Text style={s.fieldLabel}>Notes</Text>
              <TextInput style={[s.fieldInput, { height: 60, textAlignVertical: 'top' }]} value={leadNotes} onChangeText={setLeadNotes} placeholder="Additional details..." placeholderTextColor={COLORS.textMuted} multiline numberOfLines={2} />

              <View style={s.modalActions}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setCrmModalVisible(false); resetCrmForm(); }} disabled={crmMutation.isPending}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.confirmBtn, crmMutation.isPending && { opacity: 0.6 }]} onPress={handleCrmSubmit} disabled={crmMutation.isPending}>
                  {crmMutation.isPending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.confirmBtnText}>Create Lead</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── SMS Modal ── */}
      <Modal visible={!!smsLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>SMS — {smsLead?.name}</Text>
              <TouchableOpacity onPress={() => setSmsLead(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.fieldLabel}>Quick Templates</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.sm }}>
              {[
                `Hi ${smsLead?.name}, thank you for your enquiry. We'll reach out shortly.`,
                `Hello ${smsLead?.name}, your site visit has been confirmed!`,
                `Hi ${smsLead?.name}, just checking if you have questions. Happy to help!`,
              ].map((t, i) => (
                <TouchableOpacity key={i} style={s.smsTemplateChip} onPress={() => setSmsMessage(t)}>
                  <Text style={s.smsTemplateText}>Template {i + 1}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.fieldLabel}>Message</Text>
            <TextInput
              style={[s.fieldInput, { height: 90, textAlignVertical: 'top' }]}
              multiline
              value={smsMessage}
              onChangeText={setSmsMessage}
              maxLength={320}
              placeholder="Type your message..."
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={[s.meta, { textAlign: 'right', marginTop: 2 }]}>{smsMessage.length}/320</Text>
            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setSmsLead(null)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, (smsSending || !smsMessage.trim()) && { opacity: 0.6 }]}
                disabled={smsSending || !smsMessage.trim()}
                onPress={async () => {
                  if (!smsLead) return;
                  setSmsSending(true);
                  try {
                    await cposService.sendLeadSms(smsLead.id, smsMessage.trim());
                    Alert.alert('Sent', 'SMS delivered.');
                    setSmsLead(null);
                  } catch {
                    Alert.alert('Error', 'Failed to send SMS.');
                  } finally {
                    setSmsSending(false);
                  }
                }}
              >
                {smsSending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.confirmBtnText}>Send SMS</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Approval Modal (request or reject with comment) ── */}
      <Modal visible={!!approvalLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>
                {approvalDecide === false ? 'Reject' : 'Request Approval'} — {approvalLead?.name}
              </Text>
              <TouchableOpacity onPress={() => setApprovalLead(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {approvalDecide === null ? (
              <>
                <Text style={s.fieldLabel}>Reason for Approval</Text>
                <TextInput
                  style={[s.fieldInput, { height: 80, textAlignVertical: 'top' }]}
                  multiline
                  value={approvalReason}
                  onChangeText={setApprovalReason}
                  placeholder="e.g. High-value deal above ₹50L..."
                  placeholderTextColor={COLORS.textMuted}
                />
              </>
            ) : (
              <>
                <Text style={s.fieldLabel}>Rejection Comment (optional)</Text>
                <TextInput
                  style={[s.fieldInput, { height: 80, textAlignVertical: 'top' }]}
                  multiline
                  value={approvalComment}
                  onChangeText={setApprovalComment}
                  placeholder="Reason for rejection..."
                  placeholderTextColor={COLORS.textMuted}
                />
              </>
            )}
            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setApprovalLead(null)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, approvalSaving && { opacity: 0.6 }, approvalDecide === false && { backgroundColor: '#DC2626' }]}
                disabled={approvalSaving}
                onPress={async () => {
                  if (!approvalLead) return;
                  setApprovalSaving(true);
                  try {
                    if (approvalDecide === false) {
                      await cposService.approveOrRejectLead(approvalLead.id, false, approvalComment || undefined);
                      Alert.alert('Rejected', 'Lead has been rejected.');
                    } else {
                      await cposService.requestLeadApproval(approvalLead.id, approvalReason);
                      Alert.alert('Submitted', 'Approval request sent to admin.');
                    }
                    refetchCrm();
                    if (showApprovalQueue) refetchApprovals();
                    setApprovalLead(null);
                  } catch {
                    Alert.alert('Error', 'Action failed. Please try again.');
                  } finally {
                    setApprovalSaving(false);
                  }
                }}
              >
                {approvalSaving
                  ? <ActivityIndicator color="#FFFFFF" size="small" />
                  : <Text style={s.confirmBtnText}>{approvalDecide === false ? 'Reject' : 'Request'}</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* ── Call Log Modal ── */}
      <Modal visible={!!callLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Log Call — {callLead?.name}</Text>
              <TouchableOpacity onPress={() => setCallLead(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.fieldLabel}>Outcome</Text>
            <View style={s.choiceRow}>
              {(['CONNECTED', 'MISSED', 'BUSY'] as const).map((o) => (
                <TouchableOpacity
                  key={o}
                  style={[s.choiceChip, callOutcome === o && s.choiceChipActive]}
                  onPress={() => setCallOutcome(o)}
                >
                  <Text style={[s.choiceChipText, callOutcome === o && s.choiceChipTextActive]}>{o}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.fieldLabel}>Duration (minutes)</Text>
            <TextInput
              style={s.fieldInput}
              keyboardType="numeric"
              value={callDuration}
              onChangeText={setCallDuration}
              placeholder="5"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={s.fieldLabel}>Notes</Text>
            <TextInput
              style={[s.fieldInput, { height: 70, textAlignVertical: 'top' }]}
              multiline
              value={callNotes}
              onChangeText={setCallNotes}
              placeholder="Call summary..."
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setCallLead(null)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, callSaving && { opacity: 0.6 }]}
                disabled={callSaving}
                onPress={async () => {
                  if (!callLead) return;
                  setCallSaving(true);
                  try {
                    await cposService.logCrmCall(
                      callLead.id,
                      callOutcome,
                      Number(callDuration) || 0,
                      callNotes.trim() || undefined,
                    );
                    Alert.alert('Logged', 'Call activity recorded.');
                    setCallLead(null);
                  } catch {
                    Alert.alert('Error', 'Could not log call.');
                  } finally {
                    setCallSaving(false);
                  }
                }}
              >
                {callSaving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.confirmBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Tag Picker & Manager Modal ── */}
      <Modal visible={!!tagLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Tags — {tagLead?.name}</Text>
              <TouchableOpacity onPress={() => setTagLead(null)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {crmTags.map((t) => {
                const attached = !!tagLead?.tags?.some((lt) => lt.id === t.id);
                return (
                  <View
                    key={t.id}
                    style={[
                      s.tagChip,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: attached ? t.color : t.color + '22',
                        borderColor: t.color,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={async () => {
                        if (!tagLead) return;
                        try {
                          const updated = attached
                            ? await cposService.removeTagFromLead(tagLead.id, t.id)
                            : await cposService.addTagToLead(tagLead.id, t.id);
                          setTagLead(updated);
                          refetchCrm();
                        } catch {
                          Alert.alert('Error', 'Could not update lead tag.');
                        }
                      }}
                    >
                      <Text style={[s.tagChipText, { color: attached ? '#FFFFFF' : t.color, fontSize: 12 }]}>
                        {attached ? '✓ ' : '+ '}
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        Alert.alert('Delete Tag', `Delete tag "${t.name}" from society?`, [
                          { text: 'Cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: async () => {
                              try {
                                await cposService.deleteCrmTag(t.id);
                                refetchTags();
                                refetchCrm();
                              } catch {
                                Alert.alert('Error', 'Could not delete tag.');
                              }
                            },
                          },
                        ]);
                      }}
                    >
                      <Ionicons name="close-circle" size={14} color={attached ? '#FFFFFF' : t.color} />
                    </TouchableOpacity>
                  </View>
                );
              })}
              {crmTags.length === 0 && (
                <Text style={s.meta}>No tags yet. Create one below.</Text>
              )}
            </View>

            <Text style={[s.fieldLabel, { marginTop: 14 }]}>Create New Tag</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[s.fieldInput, { flex: 1 }]}
                value={newTagName}
                onChangeText={setNewTagName}
                placeholder="e.g. Hot Investor"
                placeholderTextColor={COLORS.textMuted}
              />
              <TouchableOpacity
                style={[s.confirmBtn, { flex: 0, paddingHorizontal: 14 }, (tagSaving || !newTagName.trim()) && { opacity: 0.6 }]}
                disabled={tagSaving || !newTagName.trim()}
                onPress={async () => {
                  setTagSaving(true);
                  try {
                    const created = await cposService.createCrmTag(newTagName.trim(), newTagColor);
                    setNewTagName('');
                    await refetchTags();
                    if (tagLead && created?.id) {
                      const updated = await cposService.addTagToLead(tagLead.id, created.id);
                      setTagLead(updated);
                      refetchCrm();
                    }
                  } catch {
                    Alert.alert('Error', 'Could not create tag.');
                  } finally {
                    setTagSaving(false);
                  }
                }}
              >
                <Text style={s.confirmBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {['#6366F1', '#059669', '#D97706', '#DC2626', '#0891B2'].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setNewTagColor(c)}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: c,
                    borderWidth: newTagColor === c ? 2.5 : 0,
                    borderColor: COLORS.text,
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Lead Email Modal ── */}
      <Modal visible={!!emailLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalCard, { maxHeight: '88%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>Email — {emailLead?.name}</Text>
                <TouchableOpacity onPress={() => setEmailLead(null)}>
                  <Ionicons name="close" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
              {crmEmailTemplates.length > 0 && (
                <>
                  <Text style={s.fieldLabel}>Templates</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.xs }}>
                    {crmEmailTemplates.map((tpl) => (
                      <TouchableOpacity
                        key={tpl.id}
                        style={s.smsTemplateChip}
                        onPress={() => {
                          setEmailSubject(tpl.subject);
                          setEmailBody(tpl.body.replace(/\{\{name\}\}/g, emailLead?.name || 'Customer'));
                        }}
                      >
                        <Text style={s.smsTemplateText}>{tpl.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              <Text style={s.fieldLabel}>Recipient Email *</Text>
              <TextInput
                style={s.fieldInput}
                keyboardType="email-address"
                autoCapitalize="none"
                value={emailTo}
                onChangeText={setEmailTo}
                placeholder="lead@example.com"
                placeholderTextColor={COLORS.textMuted}
              />
              <Text style={s.fieldLabel}>Subject *</Text>
              <TextInput
                style={s.fieldInput}
                value={emailSubject}
                onChangeText={setEmailSubject}
                placeholder="Brochure & Floor Plan Details"
                placeholderTextColor={COLORS.textMuted}
              />
              <Text style={s.fieldLabel}>Message *</Text>
              <TextInput
                style={[s.fieldInput, { height: 110, textAlignVertical: 'top' }]}
                multiline
                value={emailBody}
                onChangeText={setEmailBody}
                placeholder="Write your email message..."
                placeholderTextColor={COLORS.textMuted}
              />
              <View style={s.modalActions}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setEmailLead(null)}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.confirmBtn, (emailSending || !emailTo.trim() || !emailBody.trim()) && { opacity: 0.6 }]}
                  disabled={emailSending || !emailTo.trim() || !emailBody.trim()}
                  onPress={async () => {
                    if (!emailLead) return;
                    setEmailSending(true);
                    try {
                      await cposService.sendLeadEmail(emailLead.id, {
                        to: emailTo.trim(),
                        subject: emailSubject.trim() || 'Property Update',
                        body: emailBody.trim(),
                      });
                      Alert.alert('Sent', 'Email dispatched and logged to lead timeline.');
                      setEmailLead(null);
                      refetchCrm();
                    } catch (e: any) {
                      Alert.alert('Error', e?.response?.data?.message || e?.message || 'Failed to send email.');
                    } finally {
                      setEmailSending(false);
                    }
                  }}
                >
                  {emailSending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.confirmBtnText}>Send Email</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Lead Timeline & Site Visit Modal ── */}
      <Modal visible={!!detailLead} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalCard, { maxHeight: '85%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>360° — {detailLead?.name}</Text>
                <TouchableOpacity onPress={() => setDetailLead(null)}>
                  <Ionicons name="close" size={22} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={s.fieldLabel}>Add Activity Note</Text>
              <TextInput
                style={s.fieldInput}
                value={detailNote}
                onChangeText={setDetailNote}
                placeholder="Note or follow-up update..."
                placeholderTextColor={COLORS.textMuted}
              />
              <TouchableOpacity
                style={[s.confirmBtn, { marginTop: 8 }, detailSaving && { opacity: 0.6 }]}
                disabled={detailSaving || !detailNote.trim()}
                onPress={async () => {
                  if (!detailLead || !detailNote.trim()) return;
                  setDetailSaving(true);
                  try {
                    await cposService.addCrmActivity(detailLead.id, 'NOTE', detailNote.trim());
                    setDetailNote('');
                    const d = await cposService.getLeadDetail(detailLead.id);
                    setDetailActivities(d.activities);
                    refetchCrm();
                  } catch {
                    Alert.alert('Error', 'Could not log note.');
                  } finally {
                    setDetailSaving(false);
                  }
                }}
              >
                <Text style={s.confirmBtnText}>Save Note</Text>
              </TouchableOpacity>

              <Text style={s.fieldLabel}>Schedule Site Visit (ISO e.g. 2026-12-28T11:00)</Text>
              <TextInput
                style={s.fieldInput}
                value={detailVisitDate}
                onChangeText={setDetailVisitDate}
                placeholder="2026-12-28T11:00"
                placeholderTextColor={COLORS.textMuted}
              />
              <TouchableOpacity
                style={[s.cancelBtn, { marginTop: 8 }]}
                disabled={detailSaving || !detailVisitDate.trim()}
                onPress={async () => {
                  if (!detailLead || !detailVisitDate.trim()) return;
                  setDetailSaving(true);
                  try {
                    await cposService.scheduleCrmSiteVisit(detailLead.id, detailVisitDate.trim());
                    setDetailVisitDate('');
                    const d = await cposService.getLeadDetail(detailLead.id);
                    setDetailActivities(d.activities);
                    Alert.alert('Scheduled', 'Site visit booked.');
                  } catch (e: any) {
                    Alert.alert('Conflict / Error', e?.response?.data?.message || e?.message || 'Could not schedule visit.');
                  } finally {
                    setDetailSaving(false);
                  }
                }}
              >
                <Text style={s.cancelBtnText}>Book Site Visit</Text>
              </TouchableOpacity>

              <View style={[s.cardRow, { marginTop: 14 }]}>
                <Text style={[s.fieldLabel, { marginTop: 0, marginBottom: 0 }]}>Documents ({detailDocs.length})</Text>
                <TouchableOpacity
                  style={s.addBtn}
                  disabled={docUploading}
                  onPress={async () => {
                    if (!detailLead) return;
                    try {
                      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
                      if (picked.canceled || !picked.assets?.length) return;
                      const asset = picked.assets[0];
                      setDocUploading(true);
                      await cposService.uploadLeadDocument(detailLead.id, {
                        uri: asset.uri,
                        name: asset.name || 'document.pdf',
                        type: asset.mimeType || 'application/octet-stream',
                      });
                      const docs = await cposService.getLeadDocuments(detailLead.id);
                      setDetailDocs(docs);
                      Alert.alert('Uploaded', `${asset.name} attached to lead.`);
                    } catch {
                      Alert.alert('Error', 'Could not upload document.');
                    } finally {
                      setDocUploading(false);
                    }
                  }}
                >
                  <Ionicons name="cloud-upload-outline" size={13} color="#FFFFFF" />
                  <Text style={s.addBtnText}>{docUploading ? 'Uploading...' : 'Upload'}</Text>
                </TouchableOpacity>
              </View>
              {detailDocs.map((doc) => (
                <View key={doc.id} style={[s.cardRow, { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.text }}>{doc.fileName}</Text>
                    <Text style={s.meta}>{doc.uploadedBy || 'Agent'}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      if (!detailLead) return;
                      try {
                        await cposService.deleteLeadDocument(detailLead.id, doc.id);
                        setDetailDocs((prev) => prev.filter((d) => d.id !== doc.id));
                      } catch {
                        Alert.alert('Error', 'Could not remove document.');
                      }
                    }}
                  >
                    <Ionicons name="trash-outline" size={15} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              ))}

              <Text style={[s.fieldLabel, { marginTop: 14 }]}>Activity Timeline ({detailActivities.length})</Text>
              {detailActivities.map((act) => (
                <View key={act.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.primary }}>{act.activityType}</Text>
                  <Text style={{ fontSize: 12, color: COLORS.text }}>{act.note}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SPACING.md, paddingBottom: 40, gap: SPACING.sm },
  listContent: { padding: SPACING.md, paddingBottom: 40, gap: SPACING.sm },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  loadingText: { marginTop: SPACING.sm, fontSize: 13, color: COLORS.textMuted, fontFamily: 'DMSans-Medium' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, backgroundColor: '#0F172A',
  },
  headerBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },
  headerSub: { fontSize: 11, color: 'rgba(255,255,255,0.6)', fontFamily: 'DMSans-Regular' },

  // Hero
  heroCard: {
    backgroundColor: '#0F172A', paddingHorizontal: SPACING.md, paddingBottom: SPACING.md,
  },
  heroStatsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    backgroundColor: 'rgba(255,255,255,0.06)', padding: 10, borderRadius: RADIUS.lg,
  },
  heroStatItem: { alignItems: 'center' },
  heroStatVal: { fontSize: 15, fontWeight: '900', color: '#38BDF8', fontFamily: 'Outfit-Bold' },
  heroStatLbl: { fontSize: 9, color: '#94A3B8', marginTop: 1, fontFamily: 'DMSans-Regular' },
  heroStatDivider: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.15)' },

  // Tab Bar
  tabBar: {
    flexDirection: 'row', gap: 6,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    backgroundColor: '#0F172A',
  },
  tabItem: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  tabItemActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.5)', fontFamily: 'DMSans-Medium' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '800', fontFamily: 'Outfit-Bold' },

  // Cards
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.lg,
    borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.15)', ...SHADOWS.sm,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  meta: { fontSize: 11, color: COLORS.textMuted, fontFamily: 'DMSans-Regular', marginTop: 1 },

  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  badgeText: { fontSize: 9, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  sectionHeader: { fontSize: 14, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  sectionSub: { fontSize: 11, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },

  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.full,
  },
  addBtnText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },

  // Units
  unitNum: { fontSize: 18, fontWeight: '900', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  metricsGrid: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#F8FAFC', padding: 10, borderRadius: RADIUS.md, marginTop: SPACING.sm,
  },
  metricItem: { alignItems: 'center' },
  metricLabel: { fontSize: 8, fontWeight: '800', color: COLORS.textMuted, fontFamily: 'Outfit-Bold' },
  metricValue: { fontSize: 13, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold', marginTop: 1 },
  parkingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: SPACING.sm },
  parkingText: { fontSize: 11, color: COLORS.textSecondary, fontFamily: 'DMSans-Regular' },

  // Directory / Floor Plan
  towerCard: {
    width: 130, backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', gap: 4, ...SHADOWS.sm,
  },
  towerIconBox: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  towerName: { fontSize: 13, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  towerMeta: { fontSize: 9, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  towerProgressBg: {
    width: '100%', height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, overflow: 'hidden',
  },
  towerProgressFill: { height: '100%', backgroundColor: '#059669', borderRadius: 2 },
  towerStatsRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  towerStatText: { fontSize: 8, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  floorRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 8,
  },
  floorLabel: {
    width: 32, height: 28, borderRadius: 6,
    backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center',
  },
  floorLabelText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },
  floorUnits: { flex: 1, flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  floorUnit: {
    width: 48, height: 40, borderRadius: RADIUS.md,
    borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  floorUnitText: { fontSize: 11, fontWeight: '900', fontFamily: 'Outfit-Bold' },
  floorUnitDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },

  legendRow: { flexDirection: 'row', gap: 12, marginTop: SPACING.sm, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 9, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },

  // Tenants
  tenantUnit: { fontSize: 11, fontWeight: '800', color: COLORS.primary, fontFamily: 'Outfit-Bold' },
  tenantName: { fontSize: 15, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold', marginTop: 1 },
  tenantFinBox: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: '#F8FAFC', padding: 10, borderRadius: RADIUS.md, marginTop: SPACING.sm,
  },
  finLabel: { fontSize: 8, fontWeight: '800', color: COLORS.textMuted, fontFamily: 'Outfit-Bold' },
  finValue: { fontSize: 14, fontWeight: '900', color: COLORS.text, fontFamily: 'Outfit-Bold', marginTop: 1 },
  leaseRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: SPACING.sm },
  tenantActions: {
    flexDirection: 'row', gap: 12, marginTop: SPACING.sm,
    paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  tenantActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tenantActionText: { fontSize: 11, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  // KYC
  kycStatsBar: {
    flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    padding: SPACING.md, borderWidth: 1, borderColor: 'rgba(99,102,241,0.15)', gap: 4, ...SHADOWS.sm,
  },
  kycStatItem: { flex: 1, alignItems: 'center' },
  kycStatValue: { fontSize: 20, fontWeight: '900', fontFamily: 'Outfit-Bold' },
  kycStatLabel: { fontSize: 9, color: COLORS.textMuted, fontFamily: 'DMSans-Regular', marginTop: 1 },

  kycTenantCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.lg,
    borderWidth: 1, borderColor: 'rgba(99,102,241,0.15)', ...SHADOWS.sm,
  },
  kycDocList: { marginTop: SPACING.sm, gap: 6 },
  kycDocRow: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    backgroundColor: '#F8FAFC', borderRadius: RADIUS.md, padding: SPACING.sm,
  },
  kycDocIconBox: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
  },
  kycDocName: { fontSize: 12, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  kycDocNum: { fontSize: 10, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  kycDocExpiry: { fontSize: 9, color: '#D97706', fontFamily: 'DMSans-Medium' },
  kycStatusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
  },
  kycStatusText: { fontSize: 9, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  // NOC
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  checkText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },

  // Documents
  docCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.surface, padding: SPACING.md, borderRadius: RADIUS.xl,
    borderWidth: 1, borderColor: 'rgba(99,102,241,0.15)', ...SHADOWS.sm,
  },
  docIconBox: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  docTitle: { fontSize: 12, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },

  // CRM
  crmSummaryCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.lg,
    borderWidth: 1, borderColor: 'rgba(99,102,241,0.15)', gap: SPACING.sm, ...SHADOWS.sm,
  },
  funnelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  funnelItem: { flex: 1, alignItems: 'center', gap: 3 },
  funnelCount: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
  },
  funnelCountText: { fontSize: 15, fontWeight: '900', fontFamily: 'Outfit-Bold' },
  funnelLabel: { fontSize: 8, fontWeight: '700', color: COLORS.textMuted, fontFamily: 'DMSans-Medium', textAlign: 'center' },
  pipelineValueBox: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#F0FDF4', padding: SPACING.sm, borderRadius: RADIUS.md,
  },
  pipelineValueLabel: { fontSize: 11, fontWeight: '700', color: '#059669', fontFamily: 'DMSans-Medium' },
  pipelineValueText: { fontSize: 16, fontWeight: '900', color: '#059669', fontFamily: 'Outfit-Bold' },

  leadDetailsRow: { flexDirection: 'row', gap: 16, marginTop: SPACING.sm },
  leadDetail: {},
  leadNotes: { fontSize: 11, color: COLORS.textSecondary, fontFamily: 'DMSans-Regular', marginTop: SPACING.xs },

  tagChip: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1,
  },
  tagChipText: { fontSize: 9, fontWeight: '800', fontFamily: 'Outfit-Bold' },

  approvalBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, marginTop: SPACING.xs, alignSelf: 'flex-start',
  },
  approvalBadgeText: { fontSize: 10, fontWeight: '700', color: '#D97706', fontFamily: 'DMSans-Medium' },

  approvalQueueToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    marginTop: SPACING.md, backgroundColor: COLORS.surface,
  },
  approvalQueueToggleText: { fontSize: 12, fontWeight: '800', color: '#D97706', fontFamily: 'Outfit-Bold' },
  approvalCountBadge: {
    backgroundColor: '#D97706', borderRadius: 10, minWidth: 18, height: 18,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  approvalCountText: { fontSize: 10, fontWeight: '900', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },

  smsTemplateChip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.md,
    backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE',
  },
  smsTemplateText: { fontSize: 11, fontWeight: '700', color: '#4F6AF5', fontFamily: 'DMSans-Medium' },

  // AI Advisor
  aiHeaderIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm,
  },
  aiConfidence: { fontSize: 11, fontWeight: '800', fontFamily: 'Outfit-Bold' },
  aiInsight: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17, marginTop: 4, marginBottom: 8, fontFamily: 'DMSans-Regular' },
  aiRecBox: { backgroundColor: '#F5F3FF', padding: 10, borderRadius: RADIUS.md },
  aiRecLabel: { fontSize: 8, fontWeight: '900', color: '#7C3AED', fontFamily: 'Outfit-Bold' },
  aiRecText: { fontSize: 12, color: '#4C1D95', fontWeight: '700', marginTop: 2, fontFamily: 'DMSans-Bold' },

  // Empty
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: SPACING.xs },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold', marginTop: 8 },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', fontFamily: 'DMSans-Regular', paddingHorizontal: 30 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: SPACING.lg },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.xl, ...SHADOWS.md },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },

  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold', marginTop: SPACING.sm, marginBottom: 4 },
  fieldInput: {
    backgroundColor: '#F8FAFC', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: SPACING.md, paddingVertical: 10, fontSize: 13, color: COLORS.text, fontFamily: 'DMSans-Regular',
  },
  choiceRow: { flexDirection: 'row', gap: 6 },
  choiceChip: {
    flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#F8FAFC',
  },
  choiceChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  choiceChipText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted, fontFamily: 'DMSans-Medium' },
  choiceChipTextActive: { color: '#FFFFFF', fontWeight: '800' },

  modalActions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.lg },
  cancelBtn: {
    flex: 1, paddingVertical: SPACING.md, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, fontFamily: 'DMSans-Medium' },
  confirmBtn: {
    flex: 1.4, paddingVertical: SPACING.md, borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary, alignItems: 'center', ...SHADOWS.sm,
  },
  confirmBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF', fontFamily: 'Outfit-Bold' },
});
