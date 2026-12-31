import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { COLORS, FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import {
  expressDeliveryService,
  type ExpressBatchManifestResponse,
} from '@/services/expressDeliveryService';
import { DualModeScanner } from '@/components/delivery/DualModeScanner';
import type { ScannerInputMode } from '@/types/shipment';

interface ReconciledParcelEntry {
  code: string;
  scannedAt: string;
  mode: ScannerInputMode;
  status: 'VERIFIED' | 'UNDELIVERED_RETURN' | 'UNKNOWN_OVERRIDE';
  overrideReason?: string;
}

export default function GateBatchReconciliationScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [focused, setFocused] = useState(true);
  const [gateId, setGateId] = useState('GATE_1');
  const [manifest, setManifest] = useState<ExpressBatchManifestResponse | null>(null);
  const [verifyingManifest, setVerifyingManifest] = useState(false);
  const [reconcilingExit, setReconcilingExit] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ ok: boolean; title: string; detail?: string } | null>(null);
  const [parcels, setParcels] = useState<ReconciledParcelEntry[]>([]);
  const [unknownFallbackCode, setUnknownFallbackCode] = useState('');
  const [unknownOverrideReason, setUnknownOverrideReason] = useState('');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const handleScanCode = async (code: string, mode: ScannerInputMode, overrideReason?: string) => {
    const clean = code.trim().toUpperCase();

    // Step 1: Verify EXP-B-... batch manifest first
    if (!manifest || expressDeliveryService.isBatchManifestCode(clean)) {
      setVerifyingManifest(true);
      try {
        const res = await expressDeliveryService.verifyBatchManifest(clean, gateId);
        setManifest(res);
        setParcels([]);
        setScanFeedback({
          ok: res.allowed,
          title: res.allowed ? `Manifest Verified · ${res.manifestCode}` : 'Manifest Held',
          detail: `${res.message} · Barrier: ${res.barrierAction}`,
        });
      } finally {
        setVerifyingManifest(false);
      }
      return;
    }

    // Step 2: Reconcile individual parcels inside the verified manifest
    if (parcels.some((p) => p.code === clean)) {
      setScanFeedback({
        ok: false,
        title: 'Duplicate Parcel Scan',
        detail: `${clean} is already reconciled in ${manifest.manifestCode}.`,
      });
      return;
    }

    const entry: ReconciledParcelEntry = {
      code: clean,
      scannedAt: new Date().toISOString(),
      mode,
      status: overrideReason ? 'UNKNOWN_OVERRIDE' : 'VERIFIED',
      overrideReason,
    };
    setParcels((prev) => [entry, ...prev]);
    setScanFeedback({
      ok: true,
      title: `Parcel Checked · ${clean}`,
      detail: `${parcels.length + 1} of ${manifest.totalPackages ?? '—'} parcels reconciled.`,
    });
  };

  const toggleParcelState = (code: string) => {
    setParcels((prev) =>
      prev.map((p) =>
        p.code === code
          ? {
              ...p,
              status: p.status === 'VERIFIED' ? 'UNDELIVERED_RETURN' : 'VERIFIED',
            }
          : p,
      ),
    );
  };

  const handleUnknownOverride = () => {
    if (!unknownFallbackCode.trim() || !unknownOverrideReason.trim()) {
      Alert.alert(
        'Override details required',
        'Enter the package/order code and an audit reason. Never match by resident name alone.',
      );
      return;
    }
    void handleScanCode(unknownFallbackCode, 'MANUAL_OVERRIDE', unknownOverrideReason);
    setUnknownFallbackCode('');
    setUnknownOverrideReason('');
  };

  const handleReconcileExit = async () => {
    if (!manifest) return;
    setReconcilingExit(true);
    try {
      const deliveredOrderIds = parcels
        .filter((p) => p.status !== 'UNDELIVERED_RETURN')
        .map((p) => p.code);
      const undeliveredOrderIds = parcels
        .filter((p) => p.status === 'UNDELIVERED_RETURN')
        .map((p) => p.code);

      const res = await expressDeliveryService.reconcileBatchExit({
        manifestCode: manifest.manifestCode,
        gateId,
        deliveredOrderIds,
        undeliveredOrderIds,
      });
      setManifest(res);
      Alert.alert(
        res.allowed ? 'Batch Reconciled' : 'Hold at Gate',
        `${res.message}\nBarrier Action: ${res.barrierAction}`,
      );
    } finally {
      setReconcilingExit(false);
    }
  };

  const verifiedCount = parcels.filter((p) => p.status !== 'UNDELIVERED_RETURN').length;
  const returnedCount = parcels.filter((p) => p.status === 'UNDELIVERED_RETURN').length;

  const scannerSection = (
    <View style={isTablet ? s.pane : undefined}>
      <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={s.rowBetween}>
          <Text style={[s.cardTitle, { color: palette.text }]}>
            {manifest ? `Active Batch: ${manifest.manifestCode}` : 'Step 1 · Scan EXP-B Manifest'}
          </Text>
          {manifest && (
            <TouchableOpacity
              onPress={() => {
                setManifest(null);
                setParcels([]);
                setScanFeedback(null);
              }}
            >
              <Text style={s.resetLink}>Switch Batch</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={[s.sub, { color: palette.textSecondary }]}>
          Separate courier batch workflow (does not alter Visitor Access QR scanning).
        </Text>

        <View style={s.gateRow}>
          {['GATE_1', 'GATE_2', 'SERVICE_GATE'].map((g) => (
            <TouchableOpacity
              key={g}
              style={[
                s.gateChip,
                gateId === g && { backgroundColor: GUARD_COLORS.accentLight, borderColor: GUARD_COLORS.accent },
              ]}
              onPress={() => setGateId(g)}
            >
              <Text style={[s.gateChipText, gateId === g && { color: GUARD_COLORS.accentDark }]}>
                {g.replace(/_/g, ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <DualModeScanner
          stepLabel={
            manifest
              ? 'Step 2 · Scan Batch Packages'
              : 'Step 1 · Scan EXP-B-... Manifest'
          }
          prompt={
            manifest
              ? 'Scan each package barcode/QR in this vendor batch to reconcile gate entry/exit.'
              : 'Scan or enter an EXP-B-... master manifest code from the courier.'
          }
          accentColor={GUARD_COLORS.accent}
          onCodeScanned={handleScanCode}
          feedback={scanFeedback}
          requireAuditReasonOnManual
          active={focused}
          busy={verifyingManifest}
          placeholder={manifest ? 'Scan parcel / order code' : 'EXP-B-4410'}
        />
      </View>
    </View>
  );

  const reconciliationSection = (
    <View style={isTablet ? s.pane : undefined}>
      {manifest ? (
        <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={s.rowBetween}>
            <Text style={[s.cardTitle, { color: palette.text }]}>Manifest Reconciliation</Text>
            <View
              style={[
                s.statusBadge,
                { backgroundColor: manifest.allowed ? '#D1FAE5' : '#FFDAD6' },
              ]}
            >
              <Text
                style={[
                  s.statusText,
                  { color: manifest.allowed ? '#006247' : '#BA1A1A' },
                ]}
              >
                {manifest.barrierAction}
              </Text>
            </View>
          </View>

          <View style={s.kpiRow}>
            <View style={s.kpiTile}>
              <Text style={s.kpiNum}>{manifest.totalPackages ?? parcels.length}</Text>
              <Text style={s.kpiLbl}>Expected</Text>
            </View>
            <View style={s.kpiTile}>
              <Text style={[s.kpiNum, { color: '#006247' }]}>{verifiedCount}</Text>
              <Text style={s.kpiLbl}>Verified</Text>
            </View>
            <View style={s.kpiTile}>
              <Text style={[s.kpiNum, { color: '#855300' }]}>{returnedCount}</Text>
              <Text style={s.kpiLbl}>Undelivered</Text>
            </View>
          </View>

          {parcels.length === 0 ? (
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              No individual packages scanned yet. Scan items on the left or log an unknown code override below.
            </Text>
          ) : (
            <View style={s.parcelList}>
              {parcels.map((p) => (
                <TouchableOpacity
                  key={p.code}
                  style={s.parcelRow}
                  onPress={() => toggleParcelState(p.code)}
                >
                  <Ionicons
                    name={p.status === 'UNDELIVERED_RETURN' ? 'return-up-back' : 'checkmark-circle'}
                    size={18}
                    color={p.status === 'UNDELIVERED_RETURN' ? '#855300' : '#006247'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.parcelCode}>{p.code}</Text>
                    <Text style={s.parcelMeta}>
                      {p.mode} · {p.status === 'UNDELIVERED_RETURN' ? 'Marked Return/Undelivered (tap to toggle)' : 'Verified'}
                      {p.overrideReason ? ` · Override: ${p.overrideReason}` : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Unknown Code Fallback */}
          <View style={s.overrideBox}>
            <Text style={s.overrideTitle}>Unknown Code Audit Fallback</Text>
            <TextInput
              style={s.input}
              value={unknownFallbackCode}
              onChangeText={setUnknownFallbackCode}
              placeholder="Unreadable / fallback package code"
              autoCapitalize="characters"
            />
            <TextInput
              style={s.input}
              value={unknownOverrideReason}
              onChangeText={setUnknownOverrideReason}
              placeholder="Audit reason (never match by resident name alone)"
            />
            <TouchableOpacity style={s.outlineBtn} onPress={handleUnknownOverride}>
              <Text style={s.outlineBtnText}>Add Audited Override</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[s.primaryBtn, { backgroundColor: GUARD_COLORS.accent }]}
            onPress={() => void handleReconcileExit()}
            disabled={reconcilingExit}
          >
            {reconcilingExit ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" />
                <Text style={s.primaryBtnText}>Reconcile Batch &amp; Gate Exit</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Ionicons name="layers-outline" size={32} color={GUARD_COLORS.accent} />
          <Text style={[s.cardTitle, { color: palette.text }]}>Bulk Vendor Batch Ready</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            Scan an `EXP-B-...` manifest code to verify expected parcel count, distinct flats notified, and exit reconciliation.
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={[s.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>Gate Batch Reconciliation</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            Bulk manifest verify &amp; package checkout ({gateId})
          </Text>
        </View>
        <TouchableOpacity
          style={s.parcelsPill}
          onPress={() => router.push('/guard/tabs/parcels')}
        >
          <Ionicons name="cube-outline" size={15} color={GUARD_COLORS.accentDark} />
          <Text style={s.parcelsPillText}>Parcels</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[s.content, isTablet && s.tabletSplit]}>
        {scannerSection}
        {reconciliationSection}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontFamily: FONTS.bold },
  sub: { fontSize: 12, fontFamily: FONTS.regular },
  parcelsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: GUARD_COLORS.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  parcelsPillText: { fontSize: 12, fontFamily: FONTS.bold, color: GUARD_COLORS.accentDark },
  content: { padding: SPACING.md, gap: 14, paddingBottom: 40 },
  tabletSplit: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  pane: { flex: 1 },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    ...SHADOWS.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontFamily: FONTS.bold },
  resetLink: { fontSize: 12, fontFamily: FONTS.bold, color: GUARD_COLORS.accent },
  gateRow: { flexDirection: 'row', gap: 8 },
  gateChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gateChipText: { fontSize: 11, fontFamily: FONTS.bold, color: COLORS.textSecondary },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.full },
  statusText: { fontSize: 11, fontFamily: FONTS.bold },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiTile: {
    flex: 1,
    backgroundColor: '#F2F3FF',
    borderRadius: RADIUS.md,
    padding: 10,
    alignItems: 'center',
  },
  kpiNum: { fontSize: 20, fontFamily: FONTS.bold, color: '#131B2E' },
  kpiLbl: { fontSize: 11, fontFamily: FONTS.medium, color: '#434655' },
  parcelList: { gap: 8 },
  parcelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: '#FAF8FF',
    borderWidth: 1,
    borderColor: '#E2E7FF',
  },
  parcelCode: { fontSize: 13, fontFamily: FONTS.bold, color: '#131B2E' },
  parcelMeta: { fontSize: 11, fontFamily: FONTS.regular, color: '#434655' },
  overrideBox: {
    borderTopWidth: 1,
    borderTopColor: '#E2E7FF',
    paddingTop: 10,
    gap: 8,
  },
  overrideTitle: { fontSize: 12, fontFamily: FONTS.bold, color: '#434655' },
  input: {
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    paddingHorizontal: 12,
    fontSize: 13,
    backgroundColor: '#FFFFFF',
  },
  outlineBtn: {
    minHeight: 40,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: GUARD_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 12, fontFamily: FONTS.bold, color: GUARD_COLORS.accentDark },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: FONTS.bold },
});
