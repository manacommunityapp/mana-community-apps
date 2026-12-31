import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { freshVendorService } from '@/services/freshVendorService';
import { shipmentService } from '@/services/shipmentService';
import { mapVendorDeliveryToShipment } from '@/utils/shipmentAdapters';
import { buildShipmentDocumentHtml, exportOrPrintDocument } from '@/utils/shipmentPrint';
import QrCodeDisplay from '@/components/common/QrCodeDisplay';
import type {
  PrintPaperFormat,
  ShipmentDocumentKind,
  ShipmentDto,
} from '@/types/shipment';

type DocTab = Extract<
  ShipmentDocumentKind,
  'CARRIER_LABEL' | 'MANA_PACKAGE_LABEL' | 'INVOICE_PACKING_SLIP'
>;

const DOC_TABS: { key: DocTab; label: string }[] = [
  { key: 'CARRIER_LABEL', label: 'Shipping Label' },
  { key: 'MANA_PACKAGE_LABEL', label: 'Package QR' },
  { key: 'INVOICE_PACKING_SLIP', label: 'Packing Slip' },
];

export default function PartnerPrintCenterScreen() {
  const router = useRouter();
  const { shipmentId } = useLocalSearchParams<{ shipmentId?: string }>();
  const { palette } = useAppTheme();

  const [shipment, setShipment] = useState<ShipmentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [docTab, setDocTab] = useState<DocTab>('CARRIER_LABEL');
  const [format, setFormat] = useState<PrintPaperFormat>('THERMAL_4X6');
  const [copies, setCopies] = useState(1);
  const [reprintReason, setReprintReason] = useState('');
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await shipmentService.getVendorShipments().catch(() => null);
        const all =
          list && list.length > 0
            ? list
            : (await freshVendorService.getMyDeliveries()).map(mapVendorDeliveryToShipment);
        if (!mounted) return;
        const found = all.find((s) => s.shipmentId === shipmentId) ?? all[0] ?? null;
        setShipment(found);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [shipmentId]);

  const carrierConfig = useMemo(
    () => shipmentService.getCarrierConfig(shipment?.carrierCode),
    [shipment?.carrierCode],
  );

  const activeDocRecord = shipment?.documents.find((d) => d.kind === docTab);
  const isReprint = (activeDocRecord?.printCount ?? 0) > 0;

  const handlePrintOrExport = async () => {
    if (!shipment) return;
    if (isReprint && !reprintReason.trim()) {
      Alert.alert('Reprint reason required', 'Enter why this document is being reprinted.');
      return;
    }
    setPrinting(true);
    try {
      const html = buildShipmentDocumentHtml(shipment, docTab, format);
      const res = await exportOrPrintDocument({
        fileName: `${shipment.shipmentId}-${docTab.toLowerCase()}.html`,
        title: `${docTab.replace(/_/g, ' ')} · ${shipment.orderNumber}`,
        htmlContent: html,
        serverDocumentUrl: activeDocRecord?.documentUrl,
        textFallback: `${shipment.shipmentId} · #${shipment.orderNumber} · ${shipment.recipientFlat}`,
      });

      if (!res.ok) {
        Alert.alert('Print did not complete', res.message);
        return;
      }

      const updated = await shipmentService
        .recordPrintEvent({
          shipmentId: shipment.shipmentId,
          documentKind: docTab,
          format,
          copies,
          reprintReason: isReprint ? reprintReason.trim() : undefined,
        })
        .catch(() => ({
          ...shipment,
          status: shipment.status === 'PACKED' ? ('LABEL_READY' as const) : shipment.status,
          documents: [
            ...shipment.documents.filter((d) => d.kind !== docTab),
            {
              kind: docTab,
              format,
              version: (activeDocRecord?.version ?? 0) + 1,
              generatedAt: new Date().toISOString(),
              printCount: (activeDocRecord?.printCount ?? 0) + copies,
              lastPrintedAt: new Date().toISOString(),
              lastReprintReason: isReprint ? reprintReason.trim() : undefined,
            },
          ],
        }));

      setShipment(updated);
      setReprintReason('');
      Alert.alert('Ready', res.message);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={[s.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>Print Center</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            {shipment ? `#${shipment.orderNumber} · ${carrierConfig.carrierName}` : 'Paperwork & Labels'}
          </Text>
        </View>
        <View style={s.printerReadyPill}>
          <Ionicons name="print-outline" size={14} color="#006247" />
          <Text style={s.printerReadyText}>OS Print / PDF</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={VENDOR_COLORS.accent} style={{ marginTop: 48 }} />
      ) : !shipment ? (
        <View style={s.empty}>
          <Text style={[s.title, { color: palette.text }]}>No shipment selected</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          {/* Document Selector */}
          <View style={s.tabRow}>
            {DOC_TABS.map((t) => {
              const selected = docTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[
                    s.tabBtn,
                    { backgroundColor: selected ? VENDOR_COLORS.accent : palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => setDocTab(t.key)}
                >
                  <Text style={[s.tabBtnText, { color: selected ? '#FFFFFF' : palette.textSecondary }]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Paper Format (Carrier-configurable) */}
          <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.sectionLabel, { color: palette.text }]}>Paper Format &amp; Copies</Text>
            <View style={s.tabRow}>
              {carrierConfig.supportedFormats.map((fmt) => (
                <TouchableOpacity
                  key={fmt}
                  style={[
                    s.fmtChip,
                    format === fmt && { borderColor: VENDOR_COLORS.accent, backgroundColor: VENDOR_COLORS.accentLight },
                  ]}
                  onPress={() => setFormat(fmt)}
                >
                  <Text style={[s.fmtText, format === fmt && { color: VENDOR_COLORS.accentDark }]}>
                    {fmt === 'THERMAL_4X6' ? '4 × 6 in Thermal' : 'A4 Sheet'}
                  </Text>
                </TouchableOpacity>
              ))}
              <View style={s.copyCounter}>
                <TouchableOpacity style={s.copyBtn} onPress={() => setCopies((c) => Math.max(1, c - 1))}>
                  <Text style={s.copyBtnText}>-</Text>
                </TouchableOpacity>
                <Text style={s.copyVal}>{copies} copy</Text>
                <TouchableOpacity style={s.copyBtn} onPress={() => setCopies((c) => Math.min(5, c + 1))}>
                  <Text style={s.copyBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Live Document Preview */}
          <View style={[s.previewCard, { backgroundColor: '#FFFFFF', borderColor: palette.border }]}>
            <View style={s.previewTop}>
              <Text style={s.previewTag}>
                {docTab === 'CARRIER_LABEL'
                  ? shipment.identityMode === 'CARRIER_AWB'
                    ? `${carrierConfig.carrierName} · AWB`
                    : 'MANA INTERNAL ROUTE LABEL'
                  : docTab === 'MANA_PACKAGE_LABEL'
                    ? 'MANA PACKAGE QR LABEL'
                    : 'INVOICE & PACKING SLIP (SEPARATE)'}
              </Text>
              <Text style={s.previewFmt}>{format === 'THERMAL_4X6' ? '4×6' : 'A4'}</Text>
            </View>

            <View style={s.previewMain}>
              <QrCodeDisplay
                value={docTab === 'MANA_PACKAGE_LABEL' ? shipment.packageQrToken : shipment.awbNumber || shipment.shipmentId}
                size={108}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.previewId}>
                  {docTab === 'MANA_PACKAGE_LABEL'
                    ? shipment.packageShortCode
                    : shipment.awbNumber || shipment.shipmentId}
                </Text>
                <Text style={s.previewLine}>Order #{shipment.orderNumber}</Text>
                <Text style={s.previewLine}>
                  To: {shipment.recipientName} ({shipment.recipientFlat})
                </Text>
                <Text style={s.previewLine}>
                  {shipment.paymentMode === 'COD' ? `Collect COD ₹${shipment.codAmount}` : 'PREPAID'}
                </Text>
              </View>
            </View>

            {docTab === 'INVOICE_PACKING_SLIP' && (
              <View style={s.slipItems}>
                {shipment.items.map((it) => (
                  <Text key={it.id} style={s.slipItemText}>
                    • {it.name} × {it.quantity}
                  </Text>
                ))}
              </View>
            )}
          </View>

          {isReprint && (
            <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.sectionLabel, { color: '#855300' }]}>
                Reprint Reason (Printed {activeDocRecord?.printCount}× previously)
              </Text>
              <TextInput
                style={s.input}
                value={reprintReason}
                onChangeText={setReprintReason}
                placeholder="e.g. Thermal smudge / damaged label"
              />
            </View>
          )}

          <TouchableOpacity
            style={[s.primaryBtn, { backgroundColor: VENDOR_COLORS.accent }]}
            onPress={() => void handlePrintOrExport()}
            disabled={printing}
          >
            {printing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                <Text style={s.primaryBtnText}>
                  {isReprint ? 'Reprint / Share Document' : 'Save PDF / Print via OS Sheet'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={s.nextScanBtn}
            onPress={() =>
              router.push(`/vendor/dispatch/dual-scan?shipmentId=${encodeURIComponent(shipment.shipmentId)}` as never)
            }
          >
            <Ionicons name="scan-outline" size={17} color="#004AC6" />
            <Text style={s.nextScanText}>Proceed to Dual Scan (AWB + Package QR)</Text>
          </TouchableOpacity>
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
  printerReadyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  printerReadyText: { fontSize: 11, fontFamily: FONTS.bold, color: '#006247' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: SPACING.md, gap: 12, paddingBottom: 40 },
  tabRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tabBtnText: { fontSize: 12, fontFamily: FONTS.bold },
  card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 14, gap: 10 },
  sectionLabel: { fontSize: 13, fontFamily: FONTS.bold },
  fmtChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
  },
  fmtText: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#131B2E' },
  copyCounter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  copyBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: '#F2F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBtnText: { fontSize: 16, fontFamily: FONTS.bold, color: '#131B2E' },
  copyVal: { fontSize: 12, fontFamily: FONTS.bold, color: '#131B2E' },
  previewCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    padding: 16,
    gap: 12,
    ...SHADOWS.sm,
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1.5,
    borderBottomColor: '#131B2E',
    paddingBottom: 6,
  },
  previewTag: { fontSize: 11, fontFamily: FONTS.bold, color: '#004AC6' },
  previewFmt: { fontSize: 11, fontFamily: FONTS.bold, color: '#131B2E' },
  previewMain: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  previewId: { fontSize: 16, fontFamily: FONTS.bold, color: '#131B2E' },
  previewLine: { fontSize: 12, fontFamily: FONTS.medium, color: '#434655' },
  slipItems: { borderTopWidth: 1, borderTopColor: '#E2E7FF', paddingTop: 8, gap: 4 },
  slipItemText: { fontSize: 12, fontFamily: FONTS.regular, color: '#131B2E' },
  input: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    paddingHorizontal: 12,
    fontSize: 13,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: FONTS.bold },
  nextScanBtn: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#004AC6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  nextScanText: { color: '#004AC6', fontSize: 13, fontFamily: FONTS.bold },
});
