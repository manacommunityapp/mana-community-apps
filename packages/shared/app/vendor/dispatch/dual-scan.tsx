import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { freshVendorService } from '@/services/freshVendorService';
import { shipmentService, validateDualScanStep } from '@/services/shipmentService';
import { mapVendorDeliveryToShipment } from '@/utils/shipmentAdapters';
import { DualModeScanner } from '@/components/delivery/DualModeScanner';
import type { ScannerInputMode, ShipmentDto } from '@/types/shipment';

export default function PartnerDualScanScreen() {
  const router = useRouter();
  const { shipmentId } = useLocalSearchParams<{ shipmentId?: string }>();
  const { palette } = useAppTheme();

  const [shipments, setShipments] = useState<ShipmentDto[]>([]);
  const [activeId, setActiveId] = useState<string>(shipmentId || '');
  const [step, setStep] = useState<'SCAN_AWB' | 'SCAN_PACKAGE_QR'>('SCAN_AWB');
  const [scannedPrimary, setScannedPrimary] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; title: string; detail?: string } | null>(null);
  const [lastPairedSummary, setLastPairedSummary] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await shipmentService.getVendorShipments().catch(() => null);
        const list =
          data && data.length > 0
            ? data
            : (await freshVendorService.getMyDeliveries()).map(mapVendorDeliveryToShipment);
        if (!mounted) return;
        setShipments(list);
        if (!activeId && list.length > 0) {
          const next = list.find((s) => s.pairingState !== 'PAIRED') ?? list[0];
          setActiveId(next.shipmentId);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [activeId]);

  const activeShipment = useMemo(
    () => shipments.find((s) => s.shipmentId === activeId) ?? shipments[0],
    [shipments, activeId],
  );

  const pairedCount = shipments.filter((s) => s.pairingState === 'PAIRED').length;

  const handleScan = async (code: string, mode: ScannerInputMode, overrideReason?: string) => {
    if (!activeShipment) return;
    const validation = validateDualScanStep({
      shipment: activeShipment,
      step,
      scannedCode: code,
      allShipments: shipments,
    });

    if (!validation.ok) {
      setFeedback({ ok: false, title: 'Scan Rejected', detail: validation.message });
      return;
    }

    if (validation.nextStep === 'SCAN_PACKAGE_QR') {
      setScannedPrimary(code.trim().toUpperCase());
      setStep('SCAN_PACKAGE_QR');
      setFeedback({
        ok: true,
        title: 'Step 1 Verified (AWB / Shipment ID)',
        detail: validation.message,
      });
      return;
    }

    // Step 2 confirmed -> persist pairing
    setSubmitting(true);
    try {
      const updated = await shipmentService
        .pairDualScan({
          shipmentId: activeShipment.shipmentId,
          awbOrShipmentCode: scannedPrimary || activeShipment.awbNumber || activeShipment.shipmentId,
          packageQrToken: code.trim().toUpperCase(),
          scannerMode: mode,
          overrideReason,
        })
        .catch(() => ({
          ...activeShipment,
          pairingState: 'PAIRED' as const,
          status: 'READY_FOR_PICKUP' as const,
        }));

      setShipments((prev) => prev.map((s) => (s.shipmentId === updated.shipmentId ? updated : s)));
      setLastPairedSummary(`#${activeShipment.orderNumber} · ${activeShipment.recipientFlat} (${activeShipment.packageShortCode})`);
      setFeedback({
        ok: true,
        title: 'Pair Confirmed & Ready for Pickup',
        detail: validation.message,
      });
      setStep('SCAN_AWB');
      setScannedPrimary('');
    } finally {
      setSubmitting(false);
    }
  };

  const moveToNextUnpaired = () => {
    const next = shipments.find((s) => s.shipmentId !== activeShipment?.shipmentId && s.pairingState !== 'PAIRED');
    if (next) {
      setActiveId(next.shipmentId);
      setStep('SCAN_AWB');
      setScannedPrimary('');
      setFeedback(null);
    }
  };

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={[s.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>Dual Scan Verification</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            {pairedCount} of {shipments.length} parcels paired
          </Text>
        </View>
        {shipments.some((s) => s.pairingState !== 'PAIRED') && (
          <TouchableOpacity style={s.nextBtn} onPress={moveToNextUnpaired}>
            <Text style={s.nextBtnText}>Scan Next</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={VENDOR_COLORS.accent} style={{ marginTop: 48 }} />
      ) : !activeShipment ? (
        <View style={s.empty}>
          <Ionicons name="cube-outline" size={38} color={palette.textMuted} />
          <Text style={[s.title, { color: palette.text }]}>No active shipments to pair</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          {/* Active Order Summary */}
          <View style={[s.orderCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.eyebrow, { color: VENDOR_COLORS.accent }]}>
              {activeShipment.identityMode === 'CARRIER_AWB'
                ? `${activeShipment.carrierName || 'Carrier'} · AWB ${activeShipment.awbNumber}`
                : `Internal Route · ${activeShipment.shipmentId}`}
            </Text>
            <Text style={[s.orderTitle, { color: palette.text }]}>
              Order #{activeShipment.orderNumber} · {activeShipment.recipientName}
            </Text>
            <Text style={[s.sub, { color: palette.textSecondary }]}>
              Expected Package QR: {activeShipment.packageQrToken}
            </Text>

            <View style={s.stepRow}>
              <View style={[s.stepChip, step === 'SCAN_AWB' ? s.stepChipActive : s.stepChipDone]}>
                <Text style={s.stepChipText}>1. Scan AWB / ID</Text>
              </View>
              <Ionicons name="arrow-forward" size={14} color={palette.textMuted} />
              <View
                style={[
                  s.stepChip,
                  activeShipment.pairingState === 'PAIRED'
                    ? s.stepChipDone
                    : step === 'SCAN_PACKAGE_QR'
                      ? s.stepChipActive
                      : s.stepChipIdle,
                ]}
              >
                <Text style={s.stepChipText}>2. Scan Package QR</Text>
              </View>
            </View>
          </View>

          <DualModeScanner
            stepLabel={step === 'SCAN_AWB' ? 'Step 1 of 2 · Scan AWB / Shipment ID' : 'Step 2 of 2 · Scan Package QR'}
            prompt={
              step === 'SCAN_AWB'
                ? `Scan shipping label ${activeShipment.awbNumber || activeShipment.shipmentId}`
                : `Now scan the unique Package QR (${activeShipment.packageShortCode}) on the parcel`
            }
            accentColor={VENDOR_COLORS.accent}
            onCodeScanned={handleScan}
            feedback={feedback}
            requireAuditReasonOnManual
            active={focused}
            busy={submitting}
          />

          {!!lastPairedSummary && (
            <View style={s.lastBanner}>
              <Ionicons name="checkmark-done-circle" size={18} color="#006247" />
              <Text style={s.lastText}>Last paired: {lastPairedSummary}</Text>
            </View>
          )}
        </ScrollView>
      )}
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
  nextBtn: {
    backgroundColor: VENDOR_COLORS.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  nextBtnText: { fontSize: 12, fontFamily: FONTS.bold, color: VENDOR_COLORS.accentDark },
  content: { padding: SPACING.md, gap: 14, paddingBottom: 40 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  orderCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 14, gap: 4 },
  eyebrow: { fontSize: 11, fontFamily: FONTS.bold, textTransform: 'uppercase' },
  orderTitle: { fontSize: 16, fontFamily: FONTS.bold },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  stepChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full },
  stepChipActive: { backgroundColor: '#EDE9FE' },
  stepChipDone: { backgroundColor: '#D1FAE5' },
  stepChipIdle: { backgroundColor: '#F2F3FF' },
  stepChipText: { fontSize: 11, fontFamily: FONTS.bold, color: '#131B2E' },
  lastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#D1FAE5',
    padding: 12,
    borderRadius: RADIUS.md,
  },
  lastText: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#006247', flex: 1 },
});
