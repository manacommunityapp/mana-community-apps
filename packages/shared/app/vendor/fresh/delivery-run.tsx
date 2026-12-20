import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SHADOWS } from '@/constants/config';
import { freshVendorService } from '@/services/freshVendorService';
import { LoadFailed } from '@/components/common/LoadFailed';

interface DropItem {
  id: string;
  orderId?: number;
  tower: string;
  flat: string;
  resident: string;
  orderNumber: string;
  items: string;
  status: 'PENDING' | 'DELIVERED' | 'FAILED';
}

export default function FreshDeliveryRunScreen() {
  const router = useRouter();
  const [drops, setDrops] = useState<DropItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  // OTP Handover modal state
  const [otpTarget, setOtpTarget] = useState<DropItem | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [submittingOtp, setSubmittingOtp] = useState(false);

  // Failed Delivery modal state
  const [failTarget, setFailTarget] = useState<DropItem | null>(null);
  const [failOrderIdInput, setFailOrderIdInput] = useState('');
  const [failIsPerishable, setFailIsPerishable] = useState(true);
  const [failCalls, setFailCalls] = useState('2');
  const [failWait, setFailWait] = useState('15');
  const [failReason, setFailReason] = useState('Resident unreachable');
  const [submittingFail, setSubmittingFail] = useState(false);

  useEffect(() => {
    loadDeliveries();
  }, []);

  const loadDeliveries = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const routes = await freshVendorService.getDeliveryRoutes();
      if (Array.isArray(routes) && routes.length > 0) {
        const mapped: DropItem[] = [];
        for (const r of routes) {
          let stops: any[] = [];
          try {
            stops = typeof r.routeStopsJson === 'string' ? JSON.parse(r.routeStopsJson) : [];
          } catch {
            stops = [];
          }
          for (const s of stops) {
            mapped.push({
              id: String(s.fulfilmentGroupId || mapped.length + 1),
              orderId: s.orderId ? Number(s.orderId) : undefined,
              tower: s.address?.split('-')[0]?.trim() || `Stop #${s.sequence || mapped.length + 1}`,
              flat: s.address || '',
              resident: s.residentName || 'Resident',
              orderNumber: s.orderNumber || `ORD-${mapped.length + 1}`,
              items: `${s.specialInstructions || 'Ring doorbell'}${s.isCod ? ` • COD ₹${s.cashToCollect}` : ''}`,
              status: 'PENDING',
            });
          }
        }
        setDrops(mapped);
        return;
      }
      const groups = await freshVendorService.getVendorFulfilmentGroups(1);
      if (Array.isArray(groups) && groups.length > 0) {
        const mapped: DropItem[] = groups.map((g: any, idx: number) => ({
          id: String(g.id ?? idx),
          orderId: g.orderId ? Number(g.orderId) : undefined,
          tower: g.tower || 'Community',
          flat: g.flatNo || g.flatNumber || '—',
          resident: g.customerName || g.residentName || 'Resident',
          orderNumber: g.orderNumber || (g.id ? `ORD-${g.id}` : '—'),
          items: g.itemsSummary || 'Fresh Kitchen Basket',
          status: g.status === 'DELIVERED' ? 'DELIVERED' : 'PENDING',
        }));
        setDrops(mapped);
      } else {
        setDrops([]);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const openOtpModal = (drop: DropItem) => {
    setOtpTarget(drop);
    setOtpInput('');
    setQrInput('');
  };

  const submitHandoverOtp = async () => {
    if (!otpTarget) return;
    const groupId = Number(otpTarget.id);
    if (!Number.isFinite(groupId) || groupId <= 0) {
      Alert.alert('Invalid Drop', 'Missing delivery group ID.');
      return;
    }
    if (!otpInput.trim() && !qrInput.trim()) {
      Alert.alert('OTP Required', 'Enter the 6-digit resident Handover OTP or QR token.');
      return;
    }
    setSubmittingOtp(true);
    try {
      await freshVendorService.verifyHandover(groupId, otpInput.trim(), qrInput.trim() || undefined);
      setDrops((prev) => prev.map((d) => (d.id === otpTarget.id ? { ...d, status: 'DELIVERED' } : d)));
      setOtpTarget(null);
      Alert.alert('Drop Confirmed', 'Resident handover verified and order marked delivered.');
    } catch (err: any) {
      Alert.alert(
        'Handover Failed',
        err?.response?.data?.message || err?.message || 'Invalid OTP/QR token. Please verify with resident.'
      );
    } finally {
      setSubmittingOtp(false);
    }
  };

  const openFailModal = (drop: DropItem) => {
    setFailTarget(drop);
    setFailOrderIdInput(drop.orderId ? String(drop.orderId) : '');
    setFailIsPerishable(true);
    setFailCalls('2');
    setFailWait('15');
    setFailReason('Resident unreachable');
  };

  const submitFailedDelivery = async () => {
    if (!failTarget) return;
    const orderId = Number(failOrderIdInput || failTarget.orderId);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      Alert.alert('Order ID Required', 'Enter a valid numeric Order ID.');
      return;
    }
    setSubmittingFail(true);
    try {
      await freshVendorService.markDeliveryFailed(orderId, {
        fulfilmentGroupId: Number(failTarget.id) || undefined,
        isPerishable: failIsPerishable,
        callAttempts: Number(failCalls) || 0,
        doorWaitMinutes: Number(failWait) || 0,
        reason: failReason.trim() || 'Resident unreachable',
      });
      setDrops((prev) => prev.map((d) => (d.id === failTarget.id ? { ...d, status: 'FAILED' } : d)));
      setFailTarget(null);
      Alert.alert(
        'Failure Logged',
        failIsPerishable
          ? 'Perishable delivery failure recorded and immediate refund triggered.'
          : 'Non-perishable delivery failure logged for retry (24h auto-refund rule).'
      );
    } catch (err: any) {
      Alert.alert(
        'Could Not Log Failure',
        err?.response?.data?.message || err?.message || 'Ensure call attempts (>=2) and door wait (>=15m) for non-perishable items.'
      );
    } finally {
      setSubmittingFail(false);
    }
  };

  const nextDrop = drops.find((d) => d.status === 'PENDING');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.title}>Active Delivery Run</Text>
        <TouchableOpacity style={styles.backBtn} onPress={loadDeliveries}>
          <Ionicons name="refresh" size={18} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.runnerBanner}>
          <Ionicons name="bicycle" size={24} color="#059669" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.runnerTitle}>Doorstep Delivery Queue</Text>
            <Text style={styles.runnerSub}>
              {nextDrop
                ? `Next drop: ${nextDrop.tower}${nextDrop.flat ? ` - ${nextDrop.flat}` : ''}`
                : drops.length > 0
                  ? 'All stops processed'
                  : 'No active deliveries'}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Delivery Queue</Text>

        {loading && drops.length === 0 ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginTop: 32 }} />
        ) : failed && drops.length === 0 ? (
          <LoadFailed onRetry={loadDeliveries} message="Could not load active delivery stops." />
        ) : drops.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="checkmark-circle-outline" size={40} color="#94A3B8" />
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#334155', marginTop: 10 }}>
              No active drops scheduled
            </Text>
          </View>
        ) : (
          drops.map((drop, idx) => (
            <View
              key={drop.id}
              style={[styles.dropCard, drop.status !== 'PENDING' ? styles.dropDone : styles.dropPending]}
            >
              <View style={styles.dropTop}>
                <View style={styles.seqCircle}>
                  <Text style={styles.seqText}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.flatText}>
                    {drop.tower} - {drop.flat}
                  </Text>
                  <Text style={styles.residentName}>
                    {drop.resident} · {drop.orderNumber}
                  </Text>
                </View>
                {drop.status === 'DELIVERED' ? (
                  <View style={styles.deliveredTag}>
                    <Ionicons name="checkmark-done" size={14} color="#059669" />
                    <Text style={styles.deliveredText}>Done</Text>
                  </View>
                ) : drop.status === 'FAILED' ? (
                  <View style={styles.failedTag}>
                    <Ionicons name="alert-circle" size={14} color="#B45309" />
                    <Text style={styles.failedTagText}>Failed</Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity style={styles.deliverBtn} onPress={() => openOtpModal(drop)}>
                      <Ionicons name="key-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.deliverBtnText}>OTP</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.failBtn} onPress={() => openFailModal(drop)}>
                      <Text style={styles.failBtnText}>Fail</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <Text style={styles.orderSummary}>{drop.items}</Text>
            </View>
          ))
        )}
      </ScrollView>

      {/* Handover OTP Verification Modal */}
      <Modal visible={!!otpTarget} transparent animationType="slide" onRequestClose={() => setOtpTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Verify Handover OTP</Text>
            <Text style={styles.modalSub}>
              {otpTarget?.resident} · {otpTarget?.orderNumber}
            </Text>
            <Text style={styles.inputLabel}>6-Digit Resident OTP *</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              maxLength={8}
              value={otpInput}
              onChangeText={setOtpInput}
              placeholder="Enter resident handover OTP"
            />
            <Text style={styles.inputLabel}>QR Token (Optional)</Text>
            <TextInput
              style={styles.input}
              value={qrInput}
              onChangeText={setQrInput}
              placeholder="QR-MANA-..."
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setOtpTarget(null)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmit, submittingOtp && { opacity: 0.6 }]}
                onPress={submitHandoverOtp}
                disabled={submittingOtp}
              >
                <Text style={styles.modalSubmitText}>{submittingOtp ? 'Verifying...' : 'Confirm Delivery'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Failed Delivery Modal */}
      <Modal visible={!!failTarget} transparent animationType="slide" onRequestClose={() => setFailTarget(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log Failed Delivery</Text>
            <Text style={styles.modalSub}>
              {failTarget?.resident} · {failTarget?.orderNumber}
            </Text>

            {!failTarget?.orderId && (
              <>
                <Text style={styles.inputLabel}>Order ID *</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={failOrderIdInput}
                  onChangeText={setFailOrderIdInput}
                  placeholder="Numeric Order ID"
                />
              </>
            )}

            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Perishable Item? (Immediate Refund)</Text>
              <Switch value={failIsPerishable} onValueChange={setFailIsPerishable} />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Call Attempts</Text>
                <TextInput style={styles.input} keyboardType="number-pad" value={failCalls} onChangeText={setFailCalls} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Door Wait (mins)</Text>
                <TextInput style={styles.input} keyboardType="number-pad" value={failWait} onChangeText={setFailWait} />
              </View>
            </View>

            <Text style={styles.inputLabel}>Failure Reason</Text>
            <TextInput style={styles.input} value={failReason} onChangeText={setFailReason} />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setFailTarget(null)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmit, { backgroundColor: '#D97706' }, submittingFail && { opacity: 0.6 }]}
                onPress={submitFailedDelivery}
                disabled={submittingFail}
              >
                <Text style={styles.modalSubmitText}>{submittingFail ? 'Submitting...' : 'Log Failure'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 8, borderRadius: 8, backgroundColor: '#F1F5F9' },
  title: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  container: { flex: 1 },
  content: { padding: 16 },
  runnerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginBottom: 16,
  },
  runnerTitle: { fontSize: 15, fontWeight: '700', color: '#065F46' },
  runnerSub: { fontSize: 12, color: '#059669', marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#475569', textTransform: 'uppercase', marginBottom: 12 },
  dropCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  dropDone: { borderColor: '#E2E8F0', opacity: 0.75 },
  dropPending: { borderColor: '#BAE6FD', ...SHADOWS.sm },
  dropTop: { flexDirection: 'row', alignItems: 'center' },
  seqCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  flatText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  residentName: { fontSize: 12, color: '#64748B' },
  deliveredTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  deliveredText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  failedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  failedTagText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  deliverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  deliverBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  failBtn: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  failBtnText: { color: '#B45309', fontSize: 12, fontWeight: '700' },
  orderSummary: { fontSize: 12, color: '#64748B', marginTop: 8, paddingLeft: 38 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 12, color: '#64748B', marginTop: 2, marginBottom: 10 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 8, marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancel: { paddingHorizontal: 14, paddingVertical: 9 },
  modalCancelText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  modalSubmit: {
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalSubmitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
