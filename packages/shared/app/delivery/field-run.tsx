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
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useAppTheme } from '@/context/ThemeContext';
import { FONTS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { freshVendorService } from '@/services/freshVendorService';
import { isServerUnreachable } from '@/services/apiClient';
import { shipmentService, validateFieldLoadScan } from '@/services/shipmentService';
import { mapShipmentToFieldLoadItem, mapVendorDeliveryToShipment } from '@/utils/shipmentAdapters';
import { DualModeScanner } from '@/components/delivery/DualModeScanner';
import type {
  FieldDeliveryProofRequest,
  FieldFailedAttemptRequest,
  FieldLoadScanItem,
  QueuedShipmentAction,
  ScannerInputMode,
} from '@/types/shipment';

type FieldTab = 'LOAD_SCAN' | 'STOPS' | 'OFFLINE';

const FIELD_ACCENT = '#0284C7';

const FAIL_REASONS: { code: FieldFailedAttemptRequest['reasonCode']; label: string }[] = [
  { code: 'NO_ANSWER', label: 'No answer' },
  { code: 'RECIPIENT_UNAVAILABLE', label: 'Recipient away' },
  { code: 'ADDRESS_ISSUE', label: 'Address issue' },
  { code: 'REFUSED', label: 'Refused' },
  { code: 'DAMAGED_TAMPERED', label: 'Damaged' },
];

export default function FieldRunScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();

  const [tab, setTab] = useState<FieldTab>('LOAD_SCAN');
  const [items, setItems] = useState<FieldLoadScanItem[]>([]);
  const [extraCodes, setExtraCodes] = useState<string[]>([]);
  const [queue, setQueue] = useState<QueuedShipmentAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ ok: boolean; title: string; detail?: string } | null>(null);
  const [focused, setFocused] = useState(true);

  // Stop handover modal
  const [handoverTarget, setHandoverTarget] = useState<FieldLoadScanItem | null>(null);
  const [verificationMode, setVerificationMode] = useState<'QR' | 'OTP'>('OTP');
  const [tokenOrOtp, setTokenOrOtp] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientRelation, setRecipientRelation] =
    useState<FieldDeliveryProofRequest['recipientRelation']>('RESIDENT');
  const [proofPhotoUri, setProofPhotoUri] = useState<string | undefined>();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);

  // Failed attempt modal
  const [failTarget, setFailTarget] = useState<FieldLoadScanItem | null>(null);
  const [failReasonCode, setFailReasonCode] =
    useState<FieldFailedAttemptRequest['reasonCode']>('NO_ANSWER');
  const [failCalls, setFailCalls] = useState('2');
  const [failNotes, setFailNotes] = useState('');
  const [nextAction, setNextAction] =
    useState<FieldFailedAttemptRequest['nextAction']>('RETRY');
  const [submittingFail, setSubmittingFail] = useState(false);

  // Delivered / local state markers
  const [serverConfirmedIds, setServerConfirmedIds] = useState<Record<string, boolean>>({});
  const [queuedLocalIds, setQueuedLocalIds] = useState<Record<string, boolean>>({});

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const loadRun = useCallback(async () => {
    try {
      const [remoteRun, offlineItems] = await Promise.all([
        shipmentService.getFieldDeliveryRun().catch(() => null),
        shipmentService.getOfflineQueue(),
      ]);
      setQueue(offlineItems);
      if (remoteRun && remoteRun.length > 0) {
        setItems(remoteRun);
      } else {
        const deliveries = await freshVendorService.getMyDeliveries().catch(() => []);
        setItems(deliveries.map((d) => mapShipmentToFieldLoadItem(mapVendorDeliveryToShipment(d))));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRun();
  }, [loadRun]);

  const counts = useMemo(() => {
    const expected = items.length;
    const scanned = items.filter((i) => i.loadState === 'SCANNED').length;
    const missing = items.filter((i) => i.loadState === 'EXPECTED' || i.loadState === 'MISSING').length;
    const extra = extraCodes.length;
    return { expected, scanned, missing, extra };
  }, [items, extraCodes]);

  const handleLoadScan = async (code: string, mode: ScannerInputMode) => {
    const res = validateFieldLoadScan(items, code);
    if (res.outcome === 'MALFORMED' || res.outcome === 'DUPLICATE') {
      setScanFeedback({ ok: false, title: res.outcome, detail: res.message });
      return;
    }
    if (res.outcome === 'EXTRA') {
      const upper = code.trim().toUpperCase();
      setExtraCodes((prev) => (prev.includes(upper) ? prev : [...prev, upper]));
      setScanFeedback({ ok: false, title: 'Extra Package Not Assigned', detail: res.message });
      return;
    }

    if (res.matchedShipmentId) {
      setItems((prev) =>
        prev.map((i) =>
          i.shipmentId === res.matchedShipmentId
            ? { ...i, loadState: 'SCANNED', scannedAt: new Date().toISOString() }
            : i,
        ),
      );
      setScanFeedback({ ok: true, title: 'Package Loaded', detail: res.message });
      try {
        await shipmentService.recordFieldLoadScan(res.matchedShipmentId, code, mode);
      } catch (err) {
        if (isServerUnreachable(err)) {
          const nextQueue = await shipmentService.enqueueOfflineAction('LOAD_SCAN', res.matchedShipmentId, {
            scannedCode: code,
            scannerMode: mode,
          });
          setQueue(nextQueue);
        }
      }
    }
  };

  const capturePhotoAndLocation = async () => {
    try {
      const camPerm = await ImagePicker.requestCameraPermissionsAsync();
      if (camPerm.granted) {
        const res = await ImagePicker.launchCameraAsync({ quality: 0.55 });
        if (!res.canceled && res.assets[0]?.uri) setProofPhotoUri(res.assets[0].uri);
      }
      const locPerm = await Location.requestForegroundPermissionsAsync();
      if (locPerm.granted) {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    } catch {
      Alert.alert('Capture unavailable', 'Could not access camera or GPS; OTP/QR remains required.');
    }
  };

  const handleSubmitProof = async () => {
    if (!handoverTarget) return;
    if (!tokenOrOtp.trim()) {
      Alert.alert('Verification required', 'Scan the resident QR token or enter their handover OTP.');
      return;
    }
    setSubmittingProof(true);
    const req: FieldDeliveryProofRequest = {
      shipmentId: handoverTarget.shipmentId,
      verificationMode,
      tokenOrOtp: tokenOrOtp.trim(),
      recipientName: recipientName.trim() || handoverTarget.recipientName,
      recipientRelation,
      proofPhotoUri,
      latitude: coords?.lat,
      longitude: coords?.lng,
      codCollectedAmount: handoverTarget.codAmount > 0 ? handoverTarget.codAmount : undefined,
      captureReason: 'Doorstep / gate delivery verification proof',
      idempotencyKey: `proof-${handoverTarget.shipmentId}-${Date.now()}`,
      occurredAt: new Date().toISOString(),
    };

    try {
      await shipmentService.submitFieldDeliveryProof(req);
      setServerConfirmedIds((p) => ({ ...p, [handoverTarget.shipmentId]: true }));
      setHandoverTarget(null);
      Alert.alert('Delivered (Server Confirmed)', 'Handover proof verified and recorded.');
    } catch (err: any) {
      if (isServerUnreachable(err)) {
        const nextQueue = await shipmentService.enqueueOfflineAction(
          'DELIVERY_PROOF',
          handoverTarget.shipmentId,
          req as unknown as Record<string, unknown>,
        );
        setQueue(nextQueue);
        setQueuedLocalIds((p) => ({ ...p, [handoverTarget.shipmentId]: true }));
        setHandoverTarget(null);
        Alert.alert(
          'Queued Offline (Not Yet Confirmed)',
          'Proof saved offline. Status will remain Pending Sync until connectivity returns.',
        );
      } else {
        Alert.alert('Verification failed', err?.response?.data?.message || err?.message || 'Could not confirm handover.');
      }
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleSubmitFailure = async () => {
    if (!failTarget) return;
    setSubmittingFail(true);
    const req: FieldFailedAttemptRequest = {
      shipmentId: failTarget.shipmentId,
      reasonCode: failReasonCode,
      notes: failNotes.trim() || 'Resident unreachable at delivery attempt',
      callAttempts: Number(failCalls) || 1,
      nextAction,
      idempotencyKey: `fail-${failTarget.shipmentId}-${Date.now()}`,
      occurredAt: new Date().toISOString(),
    };

    try {
      await shipmentService.submitFieldFailedAttempt(req);
      setFailTarget(null);
      Alert.alert('Failed Attempt Recorded', `Next action: ${nextAction.replace(/_/g, ' ')}`);
    } catch (err: any) {
      if (isServerUnreachable(err)) {
        const nextQueue = await shipmentService.enqueueOfflineAction(
          'FAILED_ATTEMPT',
          failTarget.shipmentId,
          req as unknown as Record<string, unknown>,
        );
        setQueue(nextQueue);
        setQueuedLocalIds((p) => ({ ...p, [failTarget.shipmentId]: true }));
        setFailTarget(null);
        Alert.alert('Queued Offline', 'Failed attempt saved to offline sync queue.');
      } else {
        Alert.alert('Could not save', err?.response?.data?.message || err?.message || 'Error logging attempt.');
      }
    } finally {
      setSubmittingFail(false);
    }
  };

  const handleSyncNow = async () => {
    const result = await shipmentService.syncOfflineQueue();
    setQueue(result.queue);
    Alert.alert('Sync Complete', `${result.synced} synced, ${result.failed} remaining.`);
  };

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }]} edges={['top']}>
      <View style={[s.header, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: palette.text }]}>Field Run &amp; Load Scan</Text>
          <Text style={[s.sub, { color: palette.textSecondary }]}>
            {counts.scanned}/{counts.expected} loaded · {queue.length} unsynced
          </Text>
        </View>
        {queue.length > 0 && (
          <TouchableOpacity style={s.syncPill} onPress={() => void handleSyncNow()}>
            <Ionicons name="cloud-upload-outline" size={14} color="#855300" />
            <Text style={s.syncPillText}>Sync ({queue.length})</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      <View style={s.tabBar}>
        {(
          [
            { key: 'LOAD_SCAN', label: 'Load Scan' },
            { key: 'STOPS', label: `Stops (${items.length})` },
            { key: 'OFFLINE', label: `Offline (${queue.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[s.tabBtn, active && { backgroundColor: FIELD_ACCENT, borderColor: FIELD_ACCENT }]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[s.tabText, active && { color: '#FFFFFF' }]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={FIELD_ACCENT} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadRun(); }} />}
        >
          {/* Load reconciliation tiles */}
          <View style={s.countsGrid}>
            <View style={s.countTile}>
              <Text style={s.countNum}>{counts.expected}</Text>
              <Text style={s.countLbl}>Expected</Text>
            </View>
            <View style={s.countTile}>
              <Text style={[s.countNum, { color: '#006247' }]}>{counts.scanned}</Text>
              <Text style={s.countLbl}>Scanned</Text>
            </View>
            <View style={s.countTile}>
              <Text style={[s.countNum, { color: '#855300' }]}>{counts.missing}</Text>
              <Text style={s.countLbl}>Missing</Text>
            </View>
            <View style={s.countTile}>
              <Text style={[s.countNum, { color: '#BA1A1A' }]}>{counts.extra}</Text>
              <Text style={s.countLbl}>Extra</Text>
            </View>
          </View>

          {tab === 'LOAD_SCAN' && (
            <DualModeScanner
              stepLabel="Load Scan Reconciliation"
              prompt="Scan each Shipment ID, AWB, or Package QR before departure."
              accentColor={FIELD_ACCENT}
              onCodeScanned={handleLoadScan}
              feedback={scanFeedback}
              active={focused && !handoverTarget && !failTarget}
            />
          )}

          {tab === 'STOPS' && (
            <View style={s.list}>
              {items.length === 0 ? (
                <View style={s.emptyCard}>
                  <Ionicons name="bicycle-outline" size={34} color={palette.textMuted} />
                  <Text style={s.cardTitle}>No assigned deliveries</Text>
                </View>
              ) : (
                items.map((item, idx) => {
                  const confirmed = Boolean(serverConfirmedIds[item.shipmentId]);
                  const queued = Boolean(queuedLocalIds[item.shipmentId]);
                  return (
                    <View key={item.shipmentId} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                      <View style={s.stopTop}>
                        <Text style={s.stopBadge}>Stop {idx + 1}</Text>
                        <Text style={[s.loadState, { color: item.loadState === 'SCANNED' ? '#006247' : '#855300' }]}>
                          {confirmed ? 'DELIVERED (CONFIRMED)' : queued ? 'QUEUED (UNSYNCED)' : item.loadState}
                        </Text>
                      </View>
                      <Text style={[s.cardTitle, { color: palette.text }]}>
                        #{item.orderNumber} · {item.recipientName}
                      </Text>
                      <Text style={[s.sub, { color: palette.textSecondary }]}>
                        {item.recipientFlat} · {item.codAmount > 0 ? `COD ₹${item.codAmount}` : 'Prepaid'}
                      </Text>
                      {!confirmed && (
                        <View style={s.rowGap}>
                          <TouchableOpacity
                            style={[s.actionBtn, { backgroundColor: '#006247' }]}
                            onPress={() => {
                              setHandoverTarget(item);
                              setRecipientName(item.recipientName);
                              setTokenOrOtp('');
                              setProofPhotoUri(undefined);
                            }}
                          >
                            <Ionicons name="checkmark-done-outline" size={16} color="#FFFFFF" />
                            <Text style={s.actionBtnText}>Handover &amp; Proof</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[s.outlineBtn, { borderColor: '#BA1A1A' }]}
                            onPress={() => {
                              setFailTarget(item);
                              setFailNotes('');
                            }}
                          >
                            <Text style={[s.outlineBtnText, { color: '#BA1A1A' }]}>Failed</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {tab === 'OFFLINE' && (
            <View style={s.list}>
              {queue.length === 0 ? (
                <View style={s.emptyCard}>
                  <Ionicons name="cloud-done-outline" size={34} color="#006247" />
                  <Text style={s.cardTitle}>All delivery events synced</Text>
                </View>
              ) : (
                <>
                  <TouchableOpacity style={[s.primaryBtn, { backgroundColor: FIELD_ACCENT }]} onPress={() => void handleSyncNow()}>
                    <Ionicons name="sync-outline" size={18} color="#FFFFFF" />
                    <Text style={s.actionBtnText}>Retry Offline Sync ({queue.length})</Text>
                  </TouchableOpacity>
                  {queue.map((q) => (
                    <View key={q.id} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                      <Text style={s.cardTitle}>{q.actionType} · {q.shipmentId}</Text>
                      <Text style={s.sub}>State: {q.syncState} · {q.lastError || 'Waiting for network'}</Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Handover Proof Modal */}
      <Modal visible={Boolean(handoverTarget)} transparent animationType="slide" onRequestClose={() => setHandoverTarget(null)}>
        <View style={s.modalBg}>
          <ScrollView contentContainerStyle={s.modalCard}>
            <Text style={s.cardTitle}>Delivery Proof · #{handoverTarget?.orderNumber}</Text>
            <View style={s.rowGap}>
              {(['OTP', 'QR'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[s.fmtChip, verificationMode === m && { backgroundColor: '#E0F2FE', borderColor: FIELD_ACCENT }]}
                  onPress={() => setVerificationMode(m)}
                >
                  <Text style={s.fmtText}>{m === 'OTP' ? 'Resident OTP' : 'Scan Resident QR'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {verificationMode === 'QR' ? (
              <DualModeScanner
                stepLabel="Scan Resident Handover QR"
                prompt="Scan the resident's Community pickup pass QR."
                accentColor={FIELD_ACCENT}
                onCodeScanned={(code) => setTokenOrOtp(code)}
                active={Boolean(handoverTarget)}
              />
            ) : (
              <TextInput
                style={s.input}
                value={tokenOrOtp}
                onChangeText={setTokenOrOtp}
                placeholder="Enter 4–6 digit resident OTP"
                keyboardType="number-pad"
              />
            )}
            <TextInput
              style={s.input}
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Recipient name"
            />
            <View style={s.rowGap}>
              {(['RESIDENT', 'FAMILY', 'SECURITY_GATE', 'NEIGHBOR'] as const).map((rel) => (
                <TouchableOpacity
                  key={rel}
                  style={[s.fmtChip, recipientRelation === rel && { backgroundColor: '#E0F2FE', borderColor: FIELD_ACCENT }]}
                  onPress={() => setRecipientRelation(rel)}
                >
                  <Text style={s.fmtText}>{rel.replace(/_/g, ' ')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.outlineBtn} onPress={() => void capturePhotoAndLocation()}>
              <Ionicons name="camera-outline" size={16} color={FIELD_ACCENT} />
              <Text style={[s.outlineBtnText, { color: FIELD_ACCENT }]}>
                {proofPhotoUri ? 'Photo & Location Captured ✓' : 'Capture Delivery Photo & GPS'}
              </Text>
            </TouchableOpacity>
            <View style={s.rowGap}>
              <TouchableOpacity style={s.outlineBtn} onPress={() => setHandoverTarget(null)}>
                <Text style={s.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: '#006247' }]}
                onPress={() => void handleSubmitProof()}
                disabled={submittingProof}
              >
                <Text style={s.actionBtnText}>{submittingProof ? 'Submitting…' : 'Confirm Delivery'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Failed Attempt Modal */}
      <Modal visible={Boolean(failTarget)} transparent animationType="slide" onRequestClose={() => setFailTarget(null)}>
        <View style={s.modalBg}>
          <ScrollView contentContainerStyle={s.modalCard}>
            <Text style={s.cardTitle}>Failed Delivery · #{failTarget?.orderNumber}</Text>
            <View style={s.rowGap}>
              {FAIL_REASONS.map((r) => (
                <TouchableOpacity
                  key={r.code}
                  style={[s.fmtChip, failReasonCode === r.code && { backgroundColor: '#FFDAD6', borderColor: '#BA1A1A' }]}
                  onPress={() => setFailReasonCode(r.code)}
                >
                  <Text style={s.fmtText}>{r.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={s.input}
              value={failCalls}
              onChangeText={setFailCalls}
              placeholder="Call attempts"
              keyboardType="number-pad"
            />
            <TextInput
              style={s.input}
              value={failNotes}
              onChangeText={setFailNotes}
              placeholder="Attempt notes"
            />
            <View style={s.rowGap}>
              {(['RETRY', 'HOLD_AT_GATE', 'RETURN_TO_VENDOR'] as const).map((na) => (
                <TouchableOpacity
                  key={na}
                  style={[s.fmtChip, nextAction === na && { backgroundColor: '#FEF3C7', borderColor: '#855300' }]}
                  onPress={() => setNextAction(na)}
                >
                  <Text style={s.fmtText}>{na.replace(/_/g, ' ')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={s.rowGap}>
              <TouchableOpacity style={s.outlineBtn} onPress={() => setFailTarget(null)}>
                <Text style={s.outlineBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: '#BA1A1A' }]}
                onPress={() => void handleSubmitFailure()}
                disabled={submittingFail}
              >
                <Text style={s.actionBtnText}>{submittingFail ? 'Saving…' : 'Record Failure'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  syncPillText: { fontSize: 11, fontFamily: FONTS.bold, color: '#855300' },
  tabBar: { flexDirection: 'row', gap: 8, paddingHorizontal: SPACING.md, paddingVertical: 10 },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 12, fontFamily: FONTS.bold, color: '#434655' },
  content: { padding: SPACING.md, gap: 14, paddingBottom: 40 },
  countsGrid: { flexDirection: 'row', gap: 8 },
  countTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E7FF',
    padding: 10,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  countNum: { fontSize: 20, fontFamily: FONTS.bold, color: '#131B2E' },
  countLbl: { fontSize: 11, fontFamily: FONTS.medium, color: '#434655' },
  list: { gap: 10 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E2E7FF',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  card: { borderRadius: RADIUS.lg, borderWidth: 1, padding: 14, gap: 8 },
  stopTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stopBadge: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: FIELD_ACCENT,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  loadState: { fontSize: 11, fontFamily: FONTS.bold },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold, color: '#131B2E' },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: FONTS.bold },
  outlineBtn: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  outlineBtnText: { fontSize: 13, fontFamily: FONTS.bold, color: '#131B2E' },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(19, 27, 46, 0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 18,
    gap: 12,
  },
  fmtChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#C3C6D7',
  },
  fmtText: { fontSize: 12, fontFamily: FONTS.semiBold, color: '#131B2E' },
  input: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#C3C6D7',
    paddingHorizontal: 12,
    fontSize: 14,
  },
});
