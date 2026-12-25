import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
  Modal, TextInput, ActivityIndicator, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SHADOWS } from '@/constants/config';
import procurementHubService from '@/services/procurementHubService';
import type { MsmeFinanceApplication } from '@/types/procurement';

interface FinanceProduct {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
  limit: string;
  tenure: string;
  rate: string;
  badge?: string;
  badgeColor?: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  ctaLabel: string;
}

const FINANCE_PRODUCTS: FinanceProduct[] = [
  {
    id: 'invoice-finance',
    title: 'Invoice Financing',
    subtitle: 'Finance your Purchase Orders',
    description: 'Get working capital against your confirmed purchase orders. Pay suppliers on time and extend your credit period.',
    features: [
      'Up to 90% of PO value upfront',
      'Same-day disbursal on verified POs',
      'No collateral required',
      'Repay after goods delivery',
    ],
    limit: '₹5L – ₹50L',
    tenure: '30 – 90 days',
    rate: '1.5% / month',
    badge: 'Popular',
    badgeColor: '#2563EB',
    icon: 'receipt-outline',
    iconBg: '#EFF6FF',
    iconColor: '#2563EB',
    ctaLabel: 'Apply Now',
  },
  {
    id: 'supply-chain',
    title: 'Supply Chain Finance',
    subtitle: 'Dynamic discounting for early payment',
    description: 'Pay your suppliers early and earn dynamic discounts, or extend your payment cycle with supply chain credit.',
    features: [
      'Pay suppliers early at a discount',
      'Extend payment to 60–90 days',
      'Improve supplier relationships',
      'Better credit terms from vendors',
    ],
    limit: '₹10L – ₹2Cr',
    tenure: '60 – 180 days',
    rate: '14–18% p.a.',
    icon: 'git-network-outline',
    iconBg: '#ECFDF5',
    iconColor: '#059669',
    ctaLabel: 'Explore',
  },
  {
    id: 'working-capital',
    title: 'Working Capital Loan',
    subtitle: 'Short-term credit for procurement cycles',
    description: 'Revolving credit line for recurring procurement needs. Draw down when needed, repay when cash flows in.',
    features: [
      'Revolving credit line — use & repay',
      'Ideal for monthly procurement cycles',
      'No prepayment penalty',
      'Based on your community financials',
    ],
    limit: '₹2L – ₹25L',
    tenure: '12 months',
    rate: '15–20% p.a.',
    icon: 'wallet-outline',
    iconBg: '#F5F3FF',
    iconColor: '#7C3AED',
    ctaLabel: 'Check Eligibility',
  },
  {
    id: 'gst-loan',
    title: 'GST-Backed Instant Credit',
    subtitle: 'Use your GST history for instant credit',
    description: 'Your association\'s GST payment records unlock instant pre-approved credit limits — no lengthy documentation.',
    features: [
      'Pre-approved based on GST returns',
      'Instant approval in minutes',
      'Minimal documentation',
      'Perfect for verified associations',
    ],
    limit: '₹1L – ₹20L',
    tenure: '3 – 12 months',
    rate: '16–22% p.a.',
    badge: 'Instant',
    badgeColor: '#059669',
    icon: 'document-text-outline',
    iconBg: '#FEF3C7',
    iconColor: '#D97706',
    ctaLabel: 'Apply Instantly',
  },
];

const PARTNERS = [
  { name: 'KredX',        tag: 'Invoice Finance',  color: '#1E40AF', bg: '#DBEAFE' },
  { name: 'Indifi',       tag: 'Working Capital',  color: '#065F46', bg: '#D1FAE5' },
  { name: 'M1xchange',    tag: 'TReDS Platform',   color: '#581C87', bg: '#EDE9FE' },
  { name: 'Vayana SCF',   tag: 'Supply Chain',     color: '#7C2D12', bg: '#FEF3C7' },
];

function fmt(n: number) {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(0)}L`;
  return `₹${n}`;
}

const APP_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  REQUESTED:           { bg: '#EFF6FF', text: '#1D4ED8' },
  DOCUMENTS_SUBMITTED: { bg: '#EEF2FF', text: '#4F46E5' },
  UNDER_REVIEW:        { bg: '#FEF3C7', text: '#92400E' },
  APPROVED:            { bg: '#DCFCE7', text: '#166534' },
  DISBURSED:           { bg: '#D1FAE5', text: '#065F46' },
  REJECTED:            { bg: '#FEE2E2', text: '#991B1B' },
  CANCELLED:           { bg: '#F3F4F6', text: '#4B5563' },
};

export default function ProcurementFinance() {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<FinanceProduct | null>(null);
  const [partnerName, setPartnerName] = useState('KredX');
  const [amountInput, setAmountInput] = useState('');
  const [tenureInput, setTenureInput] = useState('6');
  const [gstInput, setGstInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  const { data: eligibility, refetch: refetchElig } = useQuery({
    queryKey: ['procurement-finance-eligibility'],
    queryFn: procurementHubService.getFinanceEligibility,
  });

  const { data: applications = [], refetch: refetchApps } = useQuery({
    queryKey: ['procurement-finance-applications'],
    queryFn: procurementHubService.getFinanceApplications,
  });

  const submitMut = useMutation({
    mutationFn: () => {
      if (!selectedProduct) throw new Error('Select a product');
      return procurementHubService.submitFinanceApplication({
        productId: selectedProduct.id,
        productTitle: selectedProduct.title,
        partnerName,
        requestedAmount: amountInput ? Number(amountInput) : undefined,
        tenureMonths: tenureInput ? parseInt(tenureInput, 10) : undefined,
        gstNumber: gstInput.trim() || undefined,
        applicantPhone: phoneInput.trim() || undefined,
        notes: notesInput.trim() || undefined,
      });
    },
    onSuccess: (app) => {
      qc.invalidateQueries({ queryKey: ['procurement-finance-applications'] });
      setSelectedProduct(null);
      setAmountInput('');
      setNotesInput('');
      Alert.alert(
        'Referral Logged',
        `Reference ${app.partnerReference || `#${app.id}`} created with ${app.partnerName}. Mana does not lend directly; the partner reviews eligibility and terms.`,
      );
    },
    onError: (e: any) => Alert.alert('Error', e?.message || 'Could not submit finance referral.'),
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchElig(), refetchApps()]);
    setRefreshing(false);
  }, [refetchElig, refetchApps]);

  function openApplyModal(product: FinanceProduct) {
    setSelectedProduct(product);
    setPartnerName(PARTNERS[0].name);
  }

  return (
    <ScrollView
      style={s.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} tintColor="#2563EB" />}
    >
      {/* Header */}
      <LinearGradient colors={['#1E3A5F', '#2563EB', '#0EA5E9']} style={s.header}>
        <View style={s.headerIcon}>
          <Ionicons name="business" size={28} color="#fff" />
        </View>
        <Text style={s.headerTitle}>MSME Finance Connect</Text>
        <Text style={s.headerSub}>Unlock working capital for your procurement needs</Text>
      </LinearGradient>

      {/* Why it matters */}
      <View style={s.whyCard}>
        <Text style={s.whyTitle}>💡 Bridge your procurement cash gap</Text>
        <Text style={s.whyText}>
          Association procurement often strains monthly budgets. Mana connects you with regulated
          lending partners — we never hold customer funds or guarantee loan approval.
        </Text>
      </View>

      {/* Live Eligibility Summary */}
      {eligibility && (
        <View style={s.eligCard}>
          <Text style={s.eligTitle}>
            {eligibility.ready ? '✅ Community Readiness: Ready' : '📋 Readiness Checklist'}
          </Text>
          <Text style={{ fontSize: 12, color: '#166534', marginBottom: 8 }}>
            {eligibility.fulfilledPOs} fulfilled POs · ₹{eligibility.totalSpend.toLocaleString('en-IN')} spend · {eligibility.activeSuppliers} verified suppliers
          </Text>
          {eligibility.checks.map((c, i) => (
            <View key={i} style={s.eligRow}>
              <Ionicons name={c.met ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={c.met ? '#059669' : '#D97706'} />
              <Text style={[s.eligText, { flex: 1 }]}>{c.label} ({c.detail})</Text>
            </View>
          ))}
        </View>
      )}

      {/* Tracked Applications */}
      {applications.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Your Referral Applications ({applications.length})</Text>
          {applications.map((app: MsmeFinanceApplication) => {
            const st = APP_STATUS_COLORS[app.status] ?? { bg: '#F3F4F6', text: '#374151' };
            return (
              <View key={app.id} style={s.appCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#111827' }}>{app.productTitle}</Text>
                  <View style={{ backgroundColor: st.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: st.text }}>{app.status.replace(/_/g, ' ')}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>
                  Partner: {app.partnerName} {app.partnerReference ? `· Ref ${app.partnerReference}` : ''}
                </Text>
                {app.requestedAmount != null && (
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#1E3A5F', marginTop: 2 }}>
                    Requested: ₹{app.requestedAmount.toLocaleString('en-IN')} {app.tenureMonths ? `· ${app.tenureMonths} mo` : ''}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Finance products */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Finance Products</Text>
        {FINANCE_PRODUCTS.map(product => (
          <ProductCard key={product.id} product={product} onApply={() => openApplyModal(product)} />
        ))}
      </View>

      {/* Lending partners */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Our Lending Partners</Text>
        <Text style={s.sectionSub}>Trusted financial institutions with MSME-focused products</Text>
        <View style={s.partnersGrid}>
          {PARTNERS.map(partner => (
            <View key={partner.name} style={[s.partnerChip, { backgroundColor: partner.bg }]}>
              <Text style={[s.partnerName, { color: partner.color }]}>{partner.name}</Text>
              <Text style={[s.partnerTag, { color: partner.color + '99' }]}>{partner.tag}</Text>
            </View>
          ))}
        </View>
        <Text style={s.partnerDisclosure}>
          * Mana is a referral platform. Loan approval, interest rates and terms are at the
          discretion of regulated lending partners. Interest rates shown are indicative.
        </Text>
      </View>

      {/* How it works */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>How It Works</Text>
        <View style={s.howCard}>
          {[
            { step: '1', title: 'Request Referral', desc: 'Submit a callback request for any finance product' },
            { step: '2', title: 'Document Verification', desc: 'Share your association registration and GST details' },
            { step: '3', title: 'Partner Underwriting', desc: 'Regulated partner evaluates credit and terms' },
            { step: '4', title: 'Track Status', desc: 'Monitor application progress directly inside Mana' },
          ].map((h, i) => (
            <View key={i} style={[s.howRow, i > 0 && s.howRowBorder]}>
              <View style={s.howStep}>
                <Text style={s.howStepText}>{h.step}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.howTitle}>{h.title}</Text>
                <Text style={s.howDesc}>{h.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Apply / Referral Modal */}
      <Modal visible={selectedProduct !== null} animationType="slide" transparent onRequestClose={() => setSelectedProduct(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>{selectedProduct?.title}</Text>
            <Text style={s.modalSub}>Select a lending partner and submit a referral request</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 }}>
              {PARTNERS.map(p => (
                <TouchableOpacity
                  key={p.name}
                  onPress={() => setPartnerName(p.name)}
                  style={[s.partnerSelect, partnerName === p.name && s.partnerSelectActive]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: partnerName === p.name ? '#fff' : '#1E293B' }}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={s.modalInput} placeholder="Requested amount (₹)" keyboardType="decimal-pad" value={amountInput} onChangeText={setAmountInput} />
            <TextInput style={s.modalInput} placeholder="Tenure (months)" keyboardType="number-pad" value={tenureInput} onChangeText={setTenureInput} />
            <TextInput style={s.modalInput} placeholder="GST Number (optional)" autoCapitalize="characters" value={gstInput} onChangeText={setGstInput} />
            <TextInput style={s.modalInput} placeholder="Contact phone (optional)" keyboardType="phone-pad" value={phoneInput} onChangeText={setPhoneInput} />
            <TextInput style={[s.modalInput, { height: 64 }]} placeholder="Notes / PO reference" multiline value={notesInput} onChangeText={setNotesInput} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <TouchableOpacity style={[s.ctaBtn, { flex: 1, backgroundColor: '#E5E7EB' }]} onPress={() => setSelectedProduct(null)}>
                <Text style={{ color: '#111827', fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.ctaBtn, { flex: 1 }]} disabled={submitMut.isPending} onPress={() => submitMut.mutate()}>
                {submitMut.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaBtnText}>Submit Referral</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

function ProductCard({ product, onApply }: { product: FinanceProduct; onApply: () => void }) {
  return (
    <View style={s.productCard}>
      {product.badge && (
        <View style={[s.productBadge, { backgroundColor: product.badgeColor + '18' }]}>
          <Text style={[s.productBadgeText, { color: product.badgeColor }]}>{product.badge}</Text>
        </View>
      )}
      <View style={s.productHeader}>
        <View style={[s.productIcon, { backgroundColor: product.iconBg }]}>
          <Ionicons name={product.icon as any} size={22} color={product.iconColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.productTitle}>{product.title}</Text>
          <Text style={s.productSubtitle}>{product.subtitle}</Text>
        </View>
      </View>

      <Text style={s.productDesc}>{product.description}</Text>

      <View style={s.productMeta}>
        <View style={s.metaItem}>
          <Text style={s.metaLabel}>Limit</Text>
          <Text style={s.metaValue}>{product.limit}</Text>
        </View>
        <View style={s.metaDivider} />
        <View style={s.metaItem}>
          <Text style={s.metaLabel}>Tenure</Text>
          <Text style={s.metaValue}>{product.tenure}</Text>
        </View>
        <View style={s.metaDivider} />
        <View style={s.metaItem}>
          <Text style={s.metaLabel}>Rate</Text>
          <Text style={s.metaValue}>{product.rate}</Text>
        </View>
      </View>

      <View style={s.featureList}>
        {product.features.map((f, i) => (
          <View key={i} style={s.featureRow}>
            <Text style={s.featureDot}>✓</Text>
            <Text style={s.featureText}>{f}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={s.ctaBtn} onPress={onApply}>
        <Text style={s.ctaBtnText}>{product.ctaLabel}</Text>
        <Ionicons name="arrow-forward" size={14} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingTop: 24, paddingBottom: 28, paddingHorizontal: 20, alignItems: 'center' },
  headerIcon: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff', textAlign: 'center' },
  headerSub: { fontSize: 13, color: '#BAE6FD', textAlign: 'center', marginTop: 4 },
  whyCard: {
    backgroundColor: '#EFF6FF', borderRadius: 14, padding: 14,
    margin: 16, borderWidth: 1, borderColor: '#BFDBFE',
  },
  whyTitle: { fontSize: 14, fontWeight: '700', color: '#1D4ED8', marginBottom: 6 },
  whyText: { fontSize: 13, color: '#1E40AF', lineHeight: 20 },
  section: { paddingHorizontal: 16, marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 },
  sectionSub: { fontSize: 12, color: '#9CA3AF', marginBottom: 10 },
  productCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 12, ...SHADOWS.md ?? SHADOWS.sm,
    position: 'relative', overflow: 'hidden',
  },
  productBadge: {
    position: 'absolute', top: 12, right: 12,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12,
  },
  productBadgeText: { fontSize: 11, fontWeight: '700' },
  productHeader: { flexDirection: 'row', gap: 12, marginBottom: 10, alignItems: 'center' },
  productIcon: {
    width: 48, height: 48, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  productTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  productSubtitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  productDesc: { fontSize: 13, color: '#374151', lineHeight: 19, marginBottom: 12 },
  productMeta: {
    flexDirection: 'row', backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10,
    marginBottom: 10,
  },
  metaItem: { flex: 1, alignItems: 'center' },
  metaLabel: { fontSize: 10, color: '#9CA3AF', marginBottom: 2 },
  metaValue: { fontSize: 13, fontWeight: '700', color: '#111827' },
  metaDivider: { width: 1, backgroundColor: '#E5E7EB', marginHorizontal: 4 },
  featureList: { gap: 4, marginBottom: 12 },
  featureRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  featureDot: { fontSize: 12, color: '#059669', fontWeight: '700', marginTop: 1 },
  featureText: { flex: 1, fontSize: 12, color: '#374151', lineHeight: 18 },
  ctaBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#2563EB', borderRadius: 10, padding: 12,
  },
  ctaBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  partnersGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  partnerChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, minWidth: '45%' },
  partnerName: { fontSize: 14, fontWeight: '700' },
  partnerTag: { fontSize: 11, marginTop: 2 },
  partnerDisclosure: { fontSize: 10, color: '#9CA3AF', lineHeight: 15, marginTop: 4 },
  howCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, ...SHADOWS.sm },
  howRow: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  howRowBorder: { borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  howStep: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center',
  },
  howStepText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  howTitle: { fontSize: 13, fontWeight: '700', color: '#111827' },
  howDesc: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  eligCard: {
    backgroundColor: '#F0FDF4', borderRadius: 14, padding: 14,
    marginHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: '#BBF7D0',
  },
  eligTitle: { fontSize: 14, fontWeight: '700', color: '#065F46', marginBottom: 10 },
  eligRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 6 },
  eligText: { fontSize: 13, color: '#166534' },
  appCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, gap: 6,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#111827' },
  modalSub: { fontSize: 12, color: '#6B7280' },
  partnerSelect: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1',
  },
  partnerSelectActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  modalInput: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, color: '#111827',
  },
});
