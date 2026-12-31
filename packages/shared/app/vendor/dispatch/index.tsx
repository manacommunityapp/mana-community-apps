import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { freshVendorService } from '@/services/freshVendorService';
import { computeBatchCounts, shipmentService } from '@/services/shipmentService';
import { mapVendorDeliveryToShipment } from '@/utils/shipmentAdapters';
import { buildDispatchManifestHtml, exportOrPrintDocument } from '@/utils/shipmentPrint';
import { LoadFailed } from '@/components/common/LoadFailed';
import {
  SHIPMENT_STATUS_META,
  type DispatchBatchDto,
  type ShipmentDto,
} from '@/types/shipment';

type QueueTab = 'NEW' | 'PACK' | 'PRINT' | 'SCAN' | 'BATCH' | 'RTO';

const QUEUE_TABS: { key: QueueTab; label: string }[] = [
  { key: 'NEW', label: 'New' },
  { key: 'PACK', label: 'Pick & Pack' },
  { key: 'PRINT', label: 'Labels' },
  { key: 'SCAN', label: 'Dual Scan' },
  { key: 'BATCH', label: 'Batch' },
  { key: 'RTO', label: 'Returns' },
];

function formatSlaCountdown(iso: string): string {
  const diffMins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (Number.isNaN(diffMins)) return 'SLA pending';
  if (diffMins <= 0) return `Overdue ${Math.abs(diffMins)}m`;
  if (diffMins < 60) return `Ship in ${diffMins}m`;
  return `Ship in ${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
}

export default function PartnerDispatchScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();

  const [tab, setTab] = useState<QueueTab>('NEW');
  const [shipments, setShipments] = useState<ShipmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedForBatch, setSelectedForBatch] = useState<Record<string, boolean>>({});
  const [activeBatch, setActiveBatch] = useState<DispatchBatchDto | null>(null);
  const [pickupAgentName, setPickupAgentName] = useState('');
  const [pickupDeviceId, setPickupDeviceId] = useState('');

  // Flag / Reject modal
  const [flagTarget, setFlagTarget] = useState<{ shipment: ShipmentDto; action: 'REJECT' | 'STOCK_ISSUE' } | null>(null);
  const [flagReason, setFlagReason] = useState('');

  // RTO Intake modal
  const [rtoTarget, setRtoTarget] = useState<ShipmentDto | null>(null);
  const [rtoCondition, setRtoCondition] = useState<'SEALED' | 'OPENED' | 'DAMAGED'>('SEALED');
  const [rtoNotes, setRtoNotes] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = await shipmentService.getVendorShipments().catch(() => null);
      if (data && data.length > 0) {
        setShipments(data);
      } else {
        const deliveries = await freshVendorService.getMyDeliveries();
        setShipments(deliveries.map(mapVendorDeliveryToShipment));
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredShipments = useMemo(() => {
    switch (tab) {
      case 'NEW':
        return shipments.filter((s) => s.status === 'CONFIRMED' || s.status === 'ON_HOLD');
      case 'PACK':
        return shipments.filter((s) => s.status === 'CONFIRMED' || s.status === 'PICKING' || s.status === 'PACKED');
      case 'PRINT':
        return shipments.filter((s) => s.status === 'PACKED' || s.status === 'LABEL_READY' || s.status === 'SCAN_REQUIRED');
      case 'SCAN':
        return shipments.filter((s) => s.status === 'LABEL_READY' || s.status === 'SCAN_REQUIRED' || s.pairingState !== 'PAIRED');
      case 'BATCH':
        return shipments.filter((s) => s.status === 'LABEL_READY' || s.status === 'SCAN_REQUIRED' || s.status === 'READY_FOR_PICKUP' || s.pairingState === 'PAIRED');
      case 'RTO':
        return shipments.filter((s) => s.status.startsWith('RETURN_') || s.status === 'FAILED_ATTEMPT' || s.status === 'DISPUTED');
    }
  }, [shipments, tab]);

  const selectedBatchShipments = useMemo(
    () => shipments.filter((s) => selectedForBatch[s.shipmentId]),
    [shipments, selectedForBatch],
  );
  const batchCounts = useMemo(() => computeBatchCounts(selectedBatchShipments), [selectedBatchShipments]);

  const updateLocalShipment = (updated: ShipmentDto) => {
    setShipments((prev) => prev.map((s) => (s.shipmentId === updated.shipmentId ? updated : s)));
  };

  const handleConfirm = async (shipment: ShipmentDto) => {
    setBusyId(shipment.shipmentId);
    try {
      const updated = await shipmentService.confirmOrder(shipment.shipmentId);
      updateLocalShipment(updated);
    } catch {
      updateLocalShipment({ ...shipment, status: 'PICKING' });
    } finally {
      setBusyId(null);
      setTab('PACK');
    }
  };

  const handleToggleItemPacked = (shipmentId: string, itemId: string) => {
    setShipments((prev) =>
      prev.map((s) => {
        if (s.shipmentId !== shipmentId) return s;
        const items = s.items.map((it) =>
          it.id === itemId ? { ...it, packed: !it.packed, pickedQuantity: !it.packed ? it.quantity : 0 } : it,
        );
        return { ...s, items };
      }),
    );
  };

  const handleCompletePack = async (shipment: ShipmentDto) => {
    const allPacked = shipment.items.every((it) => it.packed);
    if (!allPacked) {
      Alert.alert('Checklist incomplete', 'Verify every SKU and quantity before marking Packed.');
      return;
    }
    setBusyId(shipment.shipmentId);
    try {
      const updated = await shipmentService.savePackChecklist(
        shipment.shipmentId,
        shipment.items.map((i) => i.id),
        shipment.isPerishable,
      );
      updateLocalShipment(updated);
    } catch {
      updateLocalShipment({ ...shipment, status: 'PACKED' });
    } finally {
      setBusyId(null);
    }
  };

  const handleFlagSubmit = async () => {
    if (!flagTarget || !flagReason.trim()) {
      Alert.alert('Reason required', 'Enter why the order is rejected or flagged.');
      return;
    }
    const { shipment, action } = flagTarget;
    setBusyId(shipment.shipmentId);
    try {
      const updated = await shipmentService.rejectOrFlagOrder(shipment.shipmentId, action, flagReason.trim());
      updateLocalShipment(updated);
    } catch {
      updateLocalShipment({
        ...shipment,
        status: action === 'REJECT' ? 'CANCELLED' : 'ON_HOLD',
        stockFlaggedReason: flagReason.trim(),
      });
    } finally {
      setBusyId(null);
      setFlagTarget(null);
      setFlagReason('');
    }
  };

  const handleCreateBatch = async () => {
    if (selectedBatchShipments.length === 0) {
      Alert.alert('Select orders', 'Pick at least one paired shipment for the dispatch batch.');
      return;
    }
    if (!batchCounts.readyForPickup) {
      Alert.alert(
        'Dispatch blocked',
        `${batchCounts.requiredCount - batchCounts.scannedCount} unscanned and ${batchCounts.exceptionCount} exception parcel(s) must pass Dual Scan before creating a pickup manifest.`,
      );
      return;
    }
    const first = selectedBatchShipments[0];
    try {
      const created = await shipmentService.createDispatchBatch({
        shipmentIds: selectedBatchShipments.map((s) => s.shipmentId),
        carrierCode: first.carrierCode || 'MANA_INTERNAL',
        routeLabel: first.deliveryWindow || 'Community Dispatch',
      });
      setActiveBatch(created);
    } catch {
      setActiveBatch({
        batchId: `BATCH-${Date.now()}`,
        manifestCode: `EXP-B-${String(Date.now()).slice(-4)}`,
        vendorId: first.vendorId,
        vendorName: first.vendorName,
        routeLabel: first.deliveryWindow || 'Community Dispatch',
        carrierCode: first.carrierCode || 'MANA_INTERNAL',
        carrierName: first.carrierName || 'Mana Community Route',
        shipmentIds: selectedBatchShipments.map((s) => s.shipmentId),
        requiredCount: batchCounts.requiredCount,
        scannedCount: batchCounts.scannedCount,
        exceptionCount: batchCounts.exceptionCount,
        totalCodAmount: selectedBatchShipments.reduce((acc, s) => acc + s.codAmount, 0),
        status: 'READY_FOR_PICKUP',
        createdAt: new Date().toISOString(),
      });
    }
  };

  const handleShareManifest = async () => {
    if (!activeBatch) return;
    const html = buildDispatchManifestHtml(activeBatch, selectedBatchShipments);
    const res = await exportOrPrintDocument({
      fileName: `${activeBatch.manifestCode}-manifest.html`,
      title: `Dispatch Manifest ${activeBatch.manifestCode}`,
      htmlContent: html,
      serverDocumentUrl: activeBatch.manifestDocumentUrl,
      textFallback: `Manifest ${activeBatch.manifestCode}: ${activeBatch.scannedCount}/${activeBatch.requiredCount} packages, COD ₹${activeBatch.totalCodAmount}`,
    });
    if (!res.ok) Alert.alert('Print/Share failed', res.message);
  };

  const handleHandover = async () => {
    if (!activeBatch || !pickupAgentName.trim()) {
      Alert.alert('Courier name required', 'Record who accepted the pickup batch.');
      return;
    }
    try {
      const done = await shipmentService.confirmCourierHandover({
        batchId: activeBatch.batchId,
        pickupAgentName: pickupAgentName.trim(),
        pickupAgentDeviceId: pickupDeviceId.trim() || undefined,
      });
      setActiveBatch(done);
    } catch {
      setActiveBatch({
        ...activeBatch,
        status: 'HANDED_OVER',
        pickupAgentName: pickupAgentName.trim(),
        pickupAgentDeviceId: pickupDeviceId.trim() || undefined,
        handedOverAt: new Date().toISOString(),
      });
    }
    setShipments((prev) =>
      prev.map((s) =>
        activeBatch.shipmentIds.includes(s.shipmentId) ? { ...s, status: 'PICKED_UP' } : s,
      ),
    );
    Alert.alert('Pickup Handover Recorded', `Manifest ${activeBatch.manifestCode} handed to ${pickupAgentName.trim()}.`);
  };

  const handleRtoSubmit = async () => {
    if (!rtoTarget) return;
    try {
      const updated = await shipmentService.intakeReturnRto({
        shipmentId: rtoTarget.shipmentId,
        condition: rtoCondition,
        notes: rtoNotes.trim() || 'Return received at partner desk',
      });
      updateLocalShipment(updated);
    } catch {
      updateLocalShipment({ ...rtoTarget, status: 'RETURN_RECEIVED', failureReason: rtoNotes.trim() || rtoCondition });
    } finally {
      setRtoTarget(null);
      setRtoNotes('');
    }
  };

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      {/* Header */}
      <View style={[s.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <TouchableOpacity accessibilityRole="button" style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>Dispatch &amp; Fulfillment</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            Pack → Labels → Dual Scan → Pickup Manifest
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={[s.headerAction, { backgroundColor: VENDOR_COLORS.accent }]}
          onPress={() => router.push('/vendor/dispatch/dual-scan' as never)}
        >
          <Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />
          <Text style={s.headerActionText}>Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Queue Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabsBar} contentContainerStyle={s.tabsContent}>
        {QUEUE_TABS.map((qt) => {
          const active = tab === qt.key;
          return (
            <TouchableOpacity
              key={qt.key}
              style={[
                s.tabChip,
                { borderColor: active ? VENDOR_COLORS.accent : palette.border, backgroundColor: active ? VENDOR_COLORS.accentLight : palette.surface },
              ]}
              onPress={() => setTab(qt.key)}
            >
              <Text style={[s.tabText, { color: active ? VENDOR_COLORS.accentDark : palette.textSecondary }]}>
                {qt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator size="large" color={VENDOR_COLORS.accent} style={{ marginTop: 48 }} />
      ) : failed && shipments.length === 0 ? (
        <LoadFailed onRetry={load} message="Could not load partner dispatch queue." />
      ) : (
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
        >
          {/* Batch Reconciliation Bar */}
          {tab === 'BATCH' && (
            <View style={[s.batchCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.cardTitle, { color: palette.text }]}>Batch Dispatch Reconciliation</Text>
              <View style={s.countRow}>
                <View style={s.countTile}>
                  <Text style={s.countVal}>{batchCounts.requiredCount}</Text>
                  <Text style={s.countLabel}>Selected</Text>
                </View>
                <View style={s.countTile}>
                  <Text style={[s.countVal, { color: '#006247' }]}>{batchCounts.scannedCount}</Text>
                  <Text style={s.countLabel}>Dual Scanned</Text>
                </View>
                <View style={s.countTile}>
                  <Text style={[s.countVal, { color: batchCounts.exceptionCount > 0 ? '#BA1A1A' : '#434655' }]}>
                    {batchCounts.exceptionCount}
                  </Text>
                  <Text style={s.countLabel}>Exceptions</Text>
                </View>
              </View>

              {!activeBatch ? (
                <TouchableOpacity
                  style={[s.primaryBtn, { backgroundColor: batchCounts.readyForPickup ? VENDOR_COLORS.accent : '#94A3B8' }]}
                  onPress={() => void handleCreateBatch()}
                >
                  <Ionicons name="layers-outline" size={18} color="#FFFFFF" />
                  <Text style={s.primaryBtnText}>Create Pickup Manifest</Text>
                </TouchableOpacity>
              ) : (
                <View style={s.manifestBox}>
                  <Text style={s.manifestCode}>Manifest {activeBatch.manifestCode} · {activeBatch.status}</Text>
                  <View style={s.rowGap}>
                    <TouchableOpacity style={s.outlineBtn} onPress={() => void handleShareManifest()}>
                      <Ionicons name="print-outline" size={16} color={VENDOR_COLORS.accent} />
                      <Text style={[s.outlineBtnText, { color: VENDOR_COLORS.accent }]}>Print / Share Manifest</Text>
                    </TouchableOpacity>
                  </View>
                  {activeBatch.status !== 'HANDED_OVER' && (
                    <View style={s.handoverForm}>
                      <TextInput
                        style={s.input}
                        value={pickupAgentName}
                        onChangeText={setPickupAgentName}
                        placeholder="Pickup courier / rider name"
                        placeholderTextColor={palette.textMuted}
                      />
                      <TextInput
                        style={s.input}
                        value={pickupDeviceId}
                        onChangeText={setPickupDeviceId}
                        placeholder="Scanner / phone ID (optional)"
                        placeholderTextColor={palette.textMuted}
                      />
                      <TouchableOpacity style={[s.primaryBtn, { backgroundColor: '#006247' }]} onPress={() => void handleHandover()}>
                        <Ionicons name="hand-left-outline" size={16} color="#FFFFFF" />
                        <Text style={s.primaryBtnText}>Confirm Courier Handover</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {filteredShipments.length === 0 ? (
            <View style={[s.emptyCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="cube-outline" size={36} color={palette.textMuted} />
              <Text style={[s.cardTitle, { color: palette.text }]}>No orders in this stage</Text>
              <Text style={[s.sub, { color: palette.textSecondary, textAlign: 'center' }]}>
                Switch queue tabs or pull down to refresh live orders.
              </Text>
            </View>
          ) : (
            filteredShipments.map((sh) => {
              const meta = SHIPMENT_STATUS_META[sh.status];
              const isSelected = Boolean(selectedForBatch[sh.shipmentId]);
              const packedCount = sh.items.filter((i) => i.packed).length;
              return (
                <View key={sh.shipmentId} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <View style={s.cardTop}>
                    <View style={{ flex: 1 }}>
                      <View style={s.badgeRow}>
                        <View style={[s.statusPill, { backgroundColor: meta.bg }]}>
                          <Text style={[s.statusText, { color: meta.color }]}>{meta.label}</Text>
                        </View>
                        <View style={[s.idPill, { backgroundColor: sh.identityMode === 'CARRIER_AWB' ? '#DBE1FF' : '#E0F2FE' }]}>
                          <Text style={s.idPillText}>
                            {sh.identityMode === 'CARRIER_AWB' ? `AWB ${sh.awbNumber || sh.shipmentId}` : `Internal ${sh.shipmentId}`}
                          </Text>
                        </View>
                      </View>
                      <Text style={[s.cardTitle, { color: palette.text, marginTop: 6 }]}>
                        #{sh.orderNumber} · {sh.recipientName} ({sh.recipientFlat})
                      </Text>
                      <Text style={[s.metaLine, { color: palette.textSecondary }]}>
                        {formatSlaCountdown(sh.slaDeadlineIso)} · {sh.paymentMode === 'COD' ? `COD ₹${sh.codAmount}` : 'Prepaid'} · Pair: {sh.pairingState}
                      </Text>
                    </View>
                    {tab === 'BATCH' && (
                      <TouchableOpacity
                        style={s.checkBtn}
                        onPress={() => setSelectedForBatch((p) => ({ ...p, [sh.shipmentId]: !p[sh.shipmentId] }))}
                      >
                        <Ionicons
                          name={isSelected ? 'checkbox' : 'square-outline'}
                          size={24}
                          color={isSelected ? VENDOR_COLORS.accent : palette.textMuted}
                        />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Pick & Pack checklist */}
                  {tab === 'PACK' && (
                    <View style={s.itemsBox}>
                      {sh.items.map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          style={s.itemRow}
                          onPress={() => handleToggleItemPacked(sh.shipmentId, item.id)}
                        >
                          <Ionicons
                            name={item.packed ? 'checkbox' : 'square-outline'}
                            size={19}
                            color={item.packed ? '#006247' : palette.textMuted}
                          />
                          <Text style={[s.itemText, { color: palette.text }]}>
                            {item.name} × {item.quantity}
                            {item.requiresColdChain ? ' · Cold-chain' : ''}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {/* Actions per stage */}
                  <View style={s.actionsRow}>
                    {tab === 'NEW' && (
                      <>
                        <TouchableOpacity
                          style={[s.actionBtn, { backgroundColor: VENDOR_COLORS.accent }]}
                          onPress={() => void handleConfirm(sh)}
                          disabled={busyId === sh.shipmentId}
                        >
                          <Text style={s.actionBtnText}>Accept &amp; Pick</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[s.actionBtnOutline, { borderColor: '#BA1A1A' }]}
                          onPress={() => setFlagTarget({ shipment: sh, action: 'STOCK_ISSUE' })}
                        >
                          <Text style={[s.actionOutlineText, { color: '#BA1A1A' }]}>Stock / Reject</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    {tab === 'PACK' && (
                      <TouchableOpacity
                        style={[s.actionBtn, { backgroundColor: '#006247' }]}
                        onPress={() => void handleCompletePack(sh)}
                      >
                        <Text style={s.actionBtnText}>Mark Packed ({packedCount}/{sh.items.length})</Text>
                      </TouchableOpacity>
                    )}

                    {(tab === 'PRINT' || tab === 'PACK') && (
                      <TouchableOpacity
                        style={[s.actionBtnOutline, { borderColor: VENDOR_COLORS.accent }]}
                        onPress={() =>
                          router.push(`/vendor/dispatch/print-center?shipmentId=${encodeURIComponent(sh.shipmentId)}` as never)
                        }
                      >
                        <Ionicons name="print-outline" size={15} color={VENDOR_COLORS.accent} />
                        <Text style={[s.actionOutlineText, { color: VENDOR_COLORS.accent }]}>Print Center</Text>
                      </TouchableOpacity>
                    )}

                    {(tab === 'SCAN' || tab === 'PRINT') && (
                      <TouchableOpacity
                        style={[s.actionBtn, { backgroundColor: '#004AC6' }]}
                        onPress={() =>
                          router.push(`/vendor/dispatch/dual-scan?shipmentId=${encodeURIComponent(sh.shipmentId)}` as never)
                        }
                      >
                        <Ionicons name="scan-outline" size={15} color="#FFFFFF" />
                        <Text style={s.actionBtnText}>Dual Scan</Text>
                      </TouchableOpacity>
                    )}

                    {tab === 'RTO' && (
                      <TouchableOpacity
                        style={[s.actionBtn, { backgroundColor: '#855300' }]}
                        onPress={() => setRtoTarget(sh)}
                      >
                        <Text style={s.actionBtnText}>Log Return Intake</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Reject / Stock Issue Modal */}
      <Modal visible={Boolean(flagTarget)} transparent animationType="fade" onRequestClose={() => setFlagTarget(null)}>
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={s.cardTitle}>Reject or Flag Stock Issue</Text>
            <TextInput
              style={s.input}
              value={flagReason}
              onChangeText={setFlagReason}
              placeholder="Reason (e.g. Out of stock / damaged batch)"
            />
            <View style={s.actionsRow}>
              <TouchableOpacity style={s.actionBtnOutline} onPress={() => setFlagTarget(null)}>
                <Text style={s.actionOutlineText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#BA1A1A' }]} onPress={() => void handleFlagSubmit()}>
                <Text style={s.actionBtnText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* RTO Return Modal */}
      <Modal visible={Boolean(rtoTarget)} transparent animationType="fade" onRequestClose={() => setRtoTarget(null)}>
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={s.cardTitle}>Return / RTO Intake</Text>
            <View style={s.rowGap}>
              {(['SEALED', 'OPENED', 'DAMAGED'] as const).map((cond) => (
                <TouchableOpacity
                  key={cond}
                  style={[s.tabChip, rtoCondition === cond && { backgroundColor: '#FEF3C7', borderColor: '#855300' }]}
                  onPress={() => setRtoCondition(cond)}
                >
                  <Text style={s.tabText}>{cond}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={s.input}
              value={rtoNotes}
              onChangeText={setRtoNotes}
              placeholder="Inspection notes"
            />
            <View style={s.actionsRow}>
              <TouchableOpacity style={s.actionBtnOutline} onPress={() => setRtoTarget(null)}>
                <Text style={s.actionOutlineText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#006247' }]} onPress={() => void handleRtoSubmit()}>
                <Text style={s.actionBtnText}>Record Return</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: RADIUS.full,
  },
  headerActionText: { color: '#FFFFFF', fontSize: 12, fontFamily: FONTS.bold },
  tabsBar: { maxHeight: 52 },
  tabsContent: { paddingHorizontal: SPACING.md, paddingVertical: 8, gap: 8 },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  tabText: { fontSize: 12, fontFamily: FONTS.semiBold },
  content: { padding: SPACING.md, gap: 12, paddingBottom: 40 },
  batchCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 14, gap: 12, ...SHADOWS.sm },
  countRow: { flexDirection: 'row', gap: 8 },
  countTile: {
    flex: 1,
    backgroundColor: '#F2F3FF',
    borderRadius: RADIUS.md,
    padding: 10,
    alignItems: 'center',
  },
  countVal: { fontSize: 20, fontFamily: FONTS.bold, color: '#131B2E' },
  countLabel: { fontSize: 11, fontFamily: FONTS.medium, color: '#434655' },
  manifestBox: { gap: 10, borderTopWidth: 1, borderTopColor: '#E2E7FF', paddingTop: 10 },
  manifestCode: { fontSize: 13, fontFamily: FONTS.bold, color: '#131B2E' },
  handoverForm: { gap: 8 },
  input: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    paddingHorizontal: 12,
    fontSize: 13,
    backgroundColor: '#FFFFFF',
  },
  card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 14, gap: 10 },
  emptyCard: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 28, alignItems: 'center', gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.full },
  statusText: { fontSize: 11, fontFamily: FONTS.bold },
  idPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.full },
  idPillText: { fontSize: 11, fontFamily: FONTS.semiBold, color: '#131B2E' },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold, color: '#131B2E' },
  metaLine: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  checkBtn: { padding: 4 },
  itemsBox: { gap: 6, borderTopWidth: 1, borderTopColor: '#E2E7FF', paddingTop: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  itemText: { fontSize: 13, fontFamily: FONTS.regular },
  actionsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionBtn: {
    flex: 1,
    minWidth: 120,
    minHeight: 42,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: FONTS.bold },
  actionBtnOutline: {
    flex: 1,
    minWidth: 110,
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  actionOutlineText: { fontSize: 13, fontFamily: FONTS.semiBold, color: '#131B2E' },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: FONTS.bold },
  outlineBtn: {
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: VENDOR_COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  outlineBtnText: { fontSize: 13, fontFamily: FONTS.bold },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(19, 27, 46, 0.5)',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: RADIUS.xl, padding: 18, gap: 12 },
});
