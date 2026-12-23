import React, { useState, useRef, useCallback, useEffect } from 'react';
import { t } from '@/utils/i18n';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, ScrollView, Modal,
  KeyboardAvoidingView, Platform, Vibration, AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, RADIUS, SPACING } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import { visitorService } from '@/services/visitorService';
import type { GateVisitor } from '@/services/gatePassState';
import { findGatePass } from '@/services/gateVisitors';
import { checkInAtGate, checkOutAtGate } from '@/services/gateCheckIn';
import { backgroundSync } from '@/services/backgroundSync';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import { requestQueue } from '@/services/requestQueue';
import { offlineSyncService } from '@/services/offlineSyncService';
import { useGateStatus } from '@/hooks/useGateStatus';
import { captureVisitorPhoto } from '@/utils/captureVisitorPhoto';
import { visitorApprovalService, type PendingApproval } from '@/services/visitorApprovalService';
import { staffService } from '@/services/staffService';
import { useAuth } from '@/hooks/useAuth';

type Mode = 'scanner' | 'manual' | 'walkin' | 'staffotp' | 'deliveryotp';

interface ScanRecord {
  code: string;
  visitorName: string;
  action: string;
  time: Date;
  ok: boolean;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  EXPECTED:    { label: 'guardScan.expected',    color: '#D97706', bg: '#FEF3C7', icon: 'time' },
  APPROVED:    { label: 'guardScan.approved',    color: '#059669', bg: '#D1FAE5', icon: 'checkmark-circle' },
  CHECKED_IN:  { label: 'guardScan.insideGate', color: '#2563EB', bg: '#DBEAFE', icon: 'enter' },
  CHECKED_OUT: { label: 'guardScan.departed',    color: '#6B7280', bg: '#F3F4F6', icon: 'exit-outline' },
  DENIED:      { label: 'guardScan.denied',      color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle' },
  REJECTED:    { label: 'guardScan.rejected',    color: '#DC2626', bg: '#FEE2E2', icon: 'ban' },
  EXPIRED:     { label: 'guardScan.expired',     color: '#9CA3AF', bg: '#F3F4F6', icon: 'hourglass' },
};

const TYPE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  GUEST:    'person',
  DELIVERY: 'cube',
  CAB:      'car',
  SERVICE:  'construct',
  FAMILY:   'heart',
  COURIER:  'mail',
  VENDOR:   'storefront',
};

function fmt(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function GuardScanScreen() {
  const router = useRouter();
  const user = useAuth(s => s.user);
  const guardName = user?.name ?? 'Guard';
  const communityId = user?.communityId ?? null;
  const { status: gateStatus } = useGateStatus();

  const [mode, setMode] = useState<Mode>('scanner');
  const [manualCode, setManualCode] = useState('');
  const [result, setResult] = useState<GateVisitor | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [lookupError, setLookupError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmDenyVisible, setConfirmDenyVisible] = useState(false);

  // Walk-in approval flow
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInPurpose, setWalkInPurpose] = useState('');
  const [walkInVehicle, setWalkInVehicle] = useState('');
  const [walkInFlat, setWalkInFlat] = useState('');
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);
  const [walkInError, setWalkInError] = useState('');
  const [walkInPending, setWalkInPending] = useState<PendingApproval | null>(null);

  // Domestic staff OTP flow
  const [staffIdInput, setStaffIdInput] = useState('');
  const [staffOtpSent, setStaffOtpSent] = useState(false);
  const [staffMaskedPhone, setStaffMaskedPhone] = useState('');
  const [staffOtpInput, setStaffOtpInput] = useState('');
  const [staffOtpLoading, setStaffOtpLoading] = useState(false);
  const [staffOtpError, setStaffOtpError] = useState('');
  const [staffOtpSuccess, setStaffOtpSuccess] = useState(false);

  // Delivery OTP flow
  const [deliveryFlat, setDeliveryFlat] = useState('');
  const [deliveryCompany, setDeliveryCompany] = useState('');
  const [deliveryOtpSent, setDeliveryOtpSent] = useState(false);
  const [deliveryMaskedPhone, setDeliveryMaskedPhone] = useState('');
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [deliveryOtpLoading, setDeliveryOtpLoading] = useState(false);
  const [deliveryOtpError, setDeliveryOtpError] = useState('');
  const [deliveryOtpSuccess, setDeliveryOtpSuccess] = useState(false);

  // Prevent double-scans & release Camera2 native memory immediately when unfocused or backgrounded
  const lastScanned = useRef<{ code: string; at: number } | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [screenFocused, setScreenFocused] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [torchOn, setTorchOn] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      return () => {
        setScreenFocused(false);
        setTorchOn(false);
      };
    }, [])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      setAppActive(next === 'active');
      if (next !== 'active') setTorchOn(false);
    });
    return () => sub.remove();
  }, []);

  const pushHistory = useCallback((rec: ScanRecord) => {
    setHistory(prev => [rec, ...prev].slice(0, 6));
  }, []);

  // Poll approval status every 4s while a walk-in request is pending
  useEffect(() => {
    if (!walkInPending || walkInPending.approvalStatus !== 'PENDING') return;
    const interval = setInterval(async () => {
      let updated: PendingApproval | null;
      try {
        updated = await visitorApprovalService.pollApprovalStatus(walkInPending.id);
        setWalkInError('');
      } catch (err: any) {
        setWalkInError(err?.message || t('guardScan.errRefresh'));
        return;
      }
      if (updated && updated.approvalStatus !== 'PENDING') {
        setWalkInPending(updated);
        clearInterval(interval);
        if (updated.approvalStatus === 'APPROVED') {
          Vibration.vibrate([80, 60, 80, 60, 120]);
          // Puts the new pass on this tablet in case the connection drops before check-in.
          void offlineGateEngine.registerAndRefreshRoster().catch(() => undefined);
        } else if (updated.approvalStatus === 'DENIED') Vibration.vibrate([200, 100, 200]);
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [walkInPending]);

  const handleWalkInSubmit = async () => {
    if (!walkInName.trim()) { setWalkInError(t('guardScan.errName')); return; }
    if (!walkInFlat.trim()) { setWalkInError(t('guardScan.errFlatNotify')); return; }
    if (!offlineSyncService.isOnline) {
      setWalkInError('Sending a walk-in request to a resident requires an internet connection.');
      return;
    }
    setWalkInError('');
    setWalkInSubmitting(true);
    try {
      const pending = await visitorApprovalService.createWalkInRequest({
        visitorName: walkInName.trim(),
        visitorPhone: walkInPhone.trim() || undefined,
        purpose: walkInPurpose.trim() || 'Walk-in visitor',
        passType: 'GUEST',
        vehicleNumber: walkInVehicle.trim() || undefined,
        flatNumber: walkInFlat.trim(),
        guardName,
      });
      setWalkInPending({ ...pending, approvalStatus: pending.approvalStatus ?? 'PENDING' });
    } catch (err: any) {
      setWalkInError(err?.message || t('guardScan.errSend'));
    } finally {
      setWalkInSubmitting(false);
    }
  };

  const resetWalkIn = () => {
    setWalkInPending(null);
    setWalkInName(''); setWalkInPhone(''); setWalkInPurpose('');
    setWalkInVehicle(''); setWalkInFlat(''); setWalkInError('');
  };

  const resetStaffOtp = () => {
    setStaffIdInput(''); setStaffOtpSent(false); setStaffMaskedPhone('');
    setStaffOtpInput(''); setStaffOtpError(''); setStaffOtpSuccess(false);
  };

  const resetDeliveryOtp = () => {
    setDeliveryFlat(''); setDeliveryCompany(''); setDeliveryOtpSent(false);
    setDeliveryMaskedPhone(''); setDeliveryOtpInput(''); setDeliveryOtpError(''); setDeliveryOtpSuccess(false);
  };

  const handleDeliverySendOtp = async () => {
    if (!deliveryFlat.trim()) { setDeliveryOtpError(t('guardScan.errFlat')); return; }
    if (!deliveryCompany.trim()) { setDeliveryOtpError(t('guardScan.errCompany')); return; }
    setDeliveryOtpError('');
    setDeliveryOtpLoading(true);
    try {
      const res = await visitorService.generateDeliveryOtp(deliveryFlat.trim(), deliveryCompany);
      setDeliveryMaskedPhone(res.maskedPhone ?? '');
      setDeliveryOtpSent(true);
    } catch (err: any) {
      setDeliveryOtpError(err?.message || t('guardScan.errSendOtp'));
    } finally {
      setDeliveryOtpLoading(false);
    }
  };

  const handleDeliveryVerifyOtp = async () => {
    if (!deliveryOtpInput.trim()) { setDeliveryOtpError(t('guardScan.errOtp')); return; }
    setDeliveryOtpError('');
    setDeliveryOtpLoading(true);
    try {
      await visitorService.verifyDeliveryOtp(deliveryFlat.trim(), deliveryOtpInput.trim());
      setDeliveryOtpSuccess(true);
      Vibration.vibrate([80, 60, 80, 60, 120]);
      pushHistory({ code: `DLVRY-${deliveryFlat.trim()}`, visitorName: t('guardScan.deliveryName', { company: deliveryCompany }), action: t('guardScan.actOtpEntry'), time: new Date(), ok: true });
    } catch (err: any) {
      setDeliveryOtpError(err?.message || 'OTP verification failed.');
    } finally {
      setDeliveryOtpLoading(false);
    }
  };

  const handleStaffRequestOtp = async () => {
    const staffId = parseInt(staffIdInput.trim(), 10);
    if (!staffId || isNaN(staffId)) { setStaffOtpError(t('guardScan.errStaffId')); return; }
    setStaffOtpError('');
    setStaffOtpLoading(true);
    try {
      const res = await staffService.requestDomesticOtp(staffId);
      setStaffMaskedPhone(res.maskedPhone ?? '');
      setStaffOtpSent(true);
    } catch (err: any) {
      setStaffOtpError(err?.message || t('guardScan.errSendOtp'));
    } finally {
      setStaffOtpLoading(false);
    }
  };

  const handleStaffVerifyOtp = async () => {
    const staffId = parseInt(staffIdInput.trim(), 10);
    if (!staffOtpInput.trim()) { setStaffOtpError(t('guardScan.errOtp')); return; }
    setStaffOtpError('');
    setStaffOtpLoading(true);
    try {
      await staffService.verifyDomesticOtp(staffId, staffOtpInput.trim());
      setStaffOtpSuccess(true);
      Vibration.vibrate([80, 60, 80, 60, 120]);
      pushHistory({ code: `STAFF-${staffId}`, visitorName: t('guardScan.staffName', { id: staffId }), action: t('guardScan.actOtpEntry'), time: new Date(), ok: true });
    } catch (err: any) {
      setStaffOtpError(err?.message || 'OTP verification failed.');
    } finally {
      setStaffOtpLoading(false);
    }
  };

  const gateAction = (pass: { id: number; passCode: string }) => ({
    pass,
    isOnline: offlineSyncService.isOnline,
    identity: user?.id ? { userId: Number(user.id), communityId } : null,
  });

  /** Checks a visitor in, or throws with the reason. Returns whether the entry is still to be sent. */
  const admit = async (pass: { id: number; passCode: string; visitorName: string }, action: string): Promise<boolean> => {
    const photo = await captureVisitorPhoto();
    const entry = await checkInAtGate({ ...gateAction(pass), photo });
    if (entry.outcome === 'REFUSED') throw new Error(entry.reason);
    const waitingToSend = entry.outcome === 'QUEUED';
    if (waitingToSend) void backgroundSync.run().catch(() => undefined);
    pushHistory({ code: pass.passCode, visitorName: pass.visitorName, action, time: new Date(), ok: true });
    Vibration.vibrate([80, 60, 80, 60, 120]);
    return waitingToSend;
  };

  const lookup = useCallback(async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setLookupError('');
    setActionError('');

    // Cooldown: same code within 3s → skip
    const now = Date.now();
    if (lastScanned.current?.code === trimmed && now - lastScanned.current.at < 3000) return;
    lastScanned.current = { code: trimmed, at: now };

    setLoading(true);
    setResult(null);
    try {
      const data = await findGatePass(trimmed, communityId, offlineSyncService.isOnline);
      setResult(data);
      Vibration.vibrate(80);
    } catch (err: any) {
      Vibration.vibrate([80, 60, 80]);
      setLookupError(err?.message || t('guardScan.errNoPass'));
      pushHistory({ code: trimmed, visitorName: '—', action: t('guardScan.actNotFound'), time: new Date(), ok: false });
    } finally {
      setLoading(false);
    }
  }, [pushHistory, communityId]);

  const handleManualVerify = () => lookup(manualCode);

  const handleCheckIn = async () => {
    if (!result) return;
    setActionError('');
    setActionLoading(true);
    try {
      const waitingToSend = await admit(result, t('guardScan.actCheckedIn'));
      setResult({ ...result, status: 'CHECKED_IN', checkedInAt: new Date().toISOString(), waitingToSend });
    } catch (err: any) {
      setActionError(err?.message || 'Check-in failed. Try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!result) return;
    setActionError('');
    setActionLoading(true);
    try {
      const exit = await checkOutAtGate(gateAction(result));
      if (exit.outcome === 'REFUSED') throw new Error(exit.reason);
      const waitingToSend = exit.outcome === 'QUEUED';
      if (waitingToSend) void backgroundSync.run().catch(() => undefined);
      setResult({ ...result, status: 'CHECKED_OUT', checkedOutAt: new Date().toISOString(), waitingToSend });
      pushHistory({ code: result.passCode, visitorName: result.visitorName, action: t('guardScan.actCheckedOut'), time: new Date(), ok: true });
      Vibration.vibrate(120);
    } catch (err: any) {
      setActionError(err?.message || 'Check-out failed. Try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeny = () => { if (!result) return; setActionError(''); setConfirmDenyVisible(true); };

  const doDeny = async () => {
    if (!result) return;
    setConfirmDenyVisible(false);
    setActionLoading(true);
    // Offline: the visitor is turned away now; the denial is saved and sent once the tablet is back.
    if (!offlineSyncService.isOnline && result.id != null && user?.id) {
      try {
        await requestQueue.enqueue({ type: 'VISITOR_DENY', passId: result.id, passCode: result.passCode }, { userId: Number(user.id), communityId });
        await offlineGateEngine.markPassUsed('VISITOR_PASS', result.id);
        setResult({ ...result, status: 'DENIED' } as typeof result);
        setActionError(t('guardOffline.deniedQueued'));
        pushHistory({ code: result.passCode, visitorName: result.visitorName, action: t('guardScan.denied'), time: new Date(), ok: false });
      } catch (err: any) {
        setActionError(err?.message || t('guardOffline.denyNeedsConnection'));
      } finally {
        setActionLoading(false);
      }
      return;
    }
    try {
      const updated = await visitorService.denyEntry(result.id);
      setResult(updated);
      pushHistory({ code: result.passCode, visitorName: result.visitorName, action: t('guardScan.denied'), time: new Date(), ok: false });
    } catch (err: any) {
      setActionError(
        offlineSyncService.isOnline ? err?.message || t('guardScan.errDeny') : t('guardOffline.denyNeedsConnection'),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const resetScan = () => {
    setResult(null);
    setManualCode('');
    lastScanned.current = null;
  };

  const statusMeta = result ? (STATUS_META[result.status] ?? STATUS_META.EXPECTED) : null;
  const typeIcon = result ? (TYPE_ICON[result.passType?.toUpperCase()] ?? 'person') : 'person';

  // Derive allowed actions from status
  const canCheckIn = result && !result.groupInvite && (result.status === 'EXPECTED' || result.status === 'APPROVED');
  const canCheckOut = result && result.status === 'CHECKED_IN';
  const canDeny = result && !result.groupInvite && (result.status === 'EXPECTED' || result.status === 'APPROVED');
  const isTerminal = result && ['CHECKED_OUT', 'DENIED', 'REJECTED', 'EXPIRED', 'CANCELLED'].includes(result.status);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>{t('guardScan.title')}</Text>
          <Text style={s.headerSub}>{t('guardScan.subtitle')}</Text>
        </View>
        {result && (
          <TouchableOpacity style={s.clearBtn} onPress={resetScan} hitSlop={8}>
            <Ionicons name="refresh" size={18} color={GUARD_COLORS.accent} />
            <Text style={s.clearBtnText}>{t('guardScan.newScan')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Mode toggle — 3 on top, 2 on bottom */}
      <View style={s.toggle}>
        <View style={s.toggleRow}>
          <TouchableOpacity
            style={[s.toggleBtn, mode === 'scanner' && s.toggleBtnActive]}
            onPress={() => setMode('scanner')}
          >
            <Ionicons name="qr-code" size={14} color={mode === 'scanner' ? '#fff' : COLORS.textMuted} />
            <Text style={[s.toggleText, mode === 'scanner' && s.toggleTextActive]}>{t('guardScan.camera')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.toggleBtn, mode === 'manual' && s.toggleBtnActive]}
            onPress={() => setMode('manual')}
          >
            <Ionicons name="keypad" size={14} color={mode === 'manual' ? '#fff' : COLORS.textMuted} />
            <Text style={[s.toggleText, mode === 'manual' && s.toggleTextActive]}>{t('guardScan.manual')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.toggleBtn, mode === 'walkin' && { backgroundColor: '#059669', ...SHADOWS.sm }]}
            onPress={() => setMode('walkin')}
          >
            <Ionicons name="person-add" size={14} color={mode === 'walkin' ? '#fff' : COLORS.textMuted} />
            <Text style={[s.toggleText, mode === 'walkin' && s.toggleTextActive]}>{t('guardScan.walkIn')}</Text>
          </TouchableOpacity>
        </View>
        <View style={s.toggleRow}>
          <TouchableOpacity
            style={[s.toggleBtn, mode === 'staffotp' && { backgroundColor: '#7C3AED', ...SHADOWS.sm }]}
            onPress={() => setMode('staffotp')}
          >
            <Ionicons name="shield-checkmark" size={14} color={mode === 'staffotp' ? '#fff' : COLORS.textMuted} />
            <Text style={[s.toggleText, mode === 'staffotp' && s.toggleTextActive]}>{t('guardScan.staffOtp')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.toggleBtn, mode === 'deliveryotp' && { backgroundColor: '#D97706', ...SHADOWS.sm }]}
            onPress={() => setMode('deliveryotp')}
          >
            <Ionicons name="cube" size={14} color={mode === 'deliveryotp' ? '#fff' : COLORS.textMuted} />
            <Text style={[s.toggleText, mode === 'deliveryotp' && s.toggleTextActive]}>{t('guardScan.deliveryOtp')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* These ask the resident or send an OTP, so they cannot work offline. */}
          {gateStatus && !gateStatus.online && (mode === 'walkin' || mode === 'staffotp' || mode === 'deliveryotp') && (
            <View style={s.errorBanner}>
              <Ionicons name="cloud-offline-outline" size={14} color={COLORS.error} />
              <Text style={s.errorBannerText}>{t('guardOffline.needsConnection')}</Text>
            </View>
          )}

          {/* Camera scanner */}
          {mode === 'scanner' && !result && (
            <View style={s.cameraBlock}>
              {permission?.granted ? (
                <View style={s.cameraWrap}>
                  {screenFocused && appActive ? (
                    <CameraView
                      style={s.camera}
                      facing="back"
                      enableTorch={torchOn}
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={({ data }) => !loading && lookup(data)}
                    />
                  ) : (
                    <View style={[s.camera, { backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }]}>
                      <ActivityIndicator size="small" color="#fff" />
                    </View>
                  )}
                  <TouchableOpacity
                    style={s.torchBtn}
                    onPress={() => setTorchOn(t => !t)}
                    activeOpacity={0.85}
                    accessibilityLabel="Toggle flashlight"
                  >
                    <Ionicons name={torchOn ? 'flashlight' : 'flashlight-outline'} size={18} color="#fff" />
                    <Text style={s.torchBtnText}>{torchOn ? t('guardScan.lightOn') : t('guardScan.torch')}</Text>
                  </TouchableOpacity>
                  {/* Frame overlay */}
                  <View style={s.frameOverlay} pointerEvents="none">
                    <View style={s.frameBorder}>
                      <View style={[s.corner, s.cornerTL]} />
                      <View style={[s.corner, s.cornerTR]} />
                      <View style={[s.corner, s.cornerBL]} />
                      <View style={[s.corner, s.cornerBR]} />
                    </View>
                    <Text style={s.frameHint}>{t('guardScan.alignQr')}</Text>
                  </View>
                  {loading && (
                    <View style={s.cameraLoading}>
                      <ActivityIndicator size="large" color="#fff" />
                      <Text style={s.cameraLoadingText}>{t('guardScan.lookingUp')}</Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={s.permissionBlock}>
                  <Ionicons name="camera-outline" size={48} color={COLORS.textMuted} />
                  <Text style={s.permissionTitle}>{t('guardScan.cameraNeeded')}</Text>
                  <Text style={s.permissionSub}>{t('guardScan.cameraNeededSub')}</Text>
                  <TouchableOpacity style={s.permissionBtn} onPress={requestPermission}>
                    <Text style={s.permissionBtnText}>{t('guardScan.allowCamera')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Manual entry */}
          {mode === 'manual' && !result && (
            <View style={s.manualBlock}>
              <Text style={s.manualLabel}>{t('guardScan.passCode')}</Text>
              <TextInput
                style={s.manualInput}
                placeholder="MANA-1234"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                value={manualCode}
                onChangeText={setManualCode}
                onSubmitEditing={handleManualVerify}
                returnKeyType="search"
              />
              <TouchableOpacity
                style={[s.verifyBtn, (!manualCode.trim() || loading) && { opacity: 0.5 }]}
                onPress={handleManualVerify}
                disabled={!manualCode.trim() || loading}
              >
                {loading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <>
                      <Ionicons name="search" size={16} color="#fff" />
                      <Text style={s.verifyBtnText}>{t('guardScan.verifyPass')}</Text>
                    </>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* Walk-In approval flow */}
          {mode === 'walkin' && (
            walkInPending ? (
              /* Waiting state */
              <View style={s.walkInWaitCard}>
                {walkInPending.approvalStatus === 'APPROVED' && (
                  <View style={s.walkInApprovedBanner}>
                    <Ionicons name="checkmark-circle" size={18} color="#059669" />
                    <Text style={s.walkInApprovedText}>{t('guardScan.residentApproved')}</Text>
                  </View>
                )}
                {walkInPending.approvalStatus === 'DENIED' && (
                  <View style={s.walkInDeniedBanner}>
                    <Ionicons name="close-circle" size={18} color="#DC2626" />
                    <Text style={s.walkInDeniedText}>
                      {t('guardScan.residentDenied')}{walkInPending.denialReason ? ` ${t('guardScan.reason', { reason: walkInPending.denialReason })}` : ''}
                    </Text>
                  </View>
                )}
                {walkInPending.approvalStatus === 'PENDING' && (
                  <View style={s.walkInPendingRow}>
                    <ActivityIndicator size="small" color="#059669" />
                    <Text style={s.walkInPendingText}>{t('guardScan.waitingDecision')}</Text>
                  </View>
                )}
                <View style={s.walkInVisitorInfo}>
                  <View style={[s.visitorAvatar, { backgroundColor: '#D1FAE5' }]}>
                    <Ionicons name="person" size={26} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.visitorName}>{walkInPending.visitorName}</Text>
                    <Text style={s.visitorType}>{walkInPending.purpose} · {walkInPending.passCode}</Text>
                    {walkInPending.gate && <Text style={s.visitorType}>{t('guardScan.gate')}: {walkInPending.gate}</Text>}
                  </View>
                </View>
                {walkInPending.approvalStatus === 'APPROVED' && (
                  <TouchableOpacity
                    style={s.walkInCheckInBtn}
                    onPress={async () => {
                      setActionLoading(true);
                      try {
                        await admit(walkInPending, t('guardScan.actWalkInIn'));
                        resetWalkIn();
                        setMode('scanner');
                      } catch (err: any) {
                        setWalkInError(err?.message || 'Check-in failed.');
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    disabled={actionLoading}
                  >
                    {actionLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <><Ionicons name="camera" size={18} color="#fff" /><Text style={s.walkInCheckInBtnText}>{t('guardScan.checkInPhoto')}</Text></>
                    }
                  </TouchableOpacity>
                )}
                {walkInError ? (
                  <View style={s.errorBanner}>
                    <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                    <Text style={s.errorBannerText}>{walkInError}</Text>
                  </View>
                ) : null}
                <TouchableOpacity style={s.walkInCancelBtn} onPress={resetWalkIn}>
                  <Text style={s.walkInCancelBtnText}>{t('guardScan.cancelNew')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Walk-in form */
              <View style={s.walkInForm}>
                <Text style={s.walkInFormTitle}>{t('guardScan.walkInTitle')}</Text>
                <Text style={s.walkInFormSub}>{t('guardScan.walkInSub')}</Text>
                {walkInError ? (
                  <View style={s.errorBanner}>
                    <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                    <Text style={s.errorBannerText}>{walkInError}</Text>
                  </View>
                ) : null}
                <Text style={s.walkInLabel}>{t('guardScan.visitorName')}</Text>
                <TextInput style={s.walkInInput} placeholder={t('guardScan.namePlaceholder')} placeholderTextColor={COLORS.textMuted}
                  value={walkInName} onChangeText={setWalkInName} />
                <Text style={s.walkInLabel}>{t('guardScan.flatNumber')}</Text>
                <TextInput style={s.walkInInput} placeholder={t('guardScan.flatPlaceholder')} autoCapitalize="characters"
                  placeholderTextColor={COLORS.textMuted} value={walkInFlat} onChangeText={setWalkInFlat} />
                <Text style={s.walkInLabel}>{t('guardScan.purpose')}</Text>
                <TextInput style={s.walkInInput} placeholder={t('guardScan.purposePlaceholder')} placeholderTextColor={COLORS.textMuted}
                  value={walkInPurpose} onChangeText={setWalkInPurpose} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.walkInLabel}>{t('guardScan.phoneOptional')}</Text>
                    <TextInput style={s.walkInInput} placeholder="9876543210" keyboardType="phone-pad"
                      placeholderTextColor={COLORS.textMuted} value={walkInPhone} onChangeText={setWalkInPhone} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.walkInLabel}>{t('guardScan.vehicleOptional')}</Text>
                    <TextInput style={s.walkInInput} placeholder="KA-01-AB-1234" autoCapitalize="characters"
                      placeholderTextColor={COLORS.textMuted} value={walkInVehicle} onChangeText={setWalkInVehicle} />
                  </View>
                </View>
                <TouchableOpacity
                  style={[s.walkInSubmitBtn, walkInSubmitting && { opacity: 0.7 }]}
                  onPress={handleWalkInSubmit}
                  disabled={walkInSubmitting}
                >
                  {walkInSubmitting
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <><Ionicons name="notifications" size={18} color="#fff" /><Text style={s.walkInSubmitBtnText}>{t('guardScan.notifyResident')}</Text></>
                  }
                </TouchableOpacity>
              </View>
            )
          )}

          {/* Staff OTP flow */}
          {mode === 'staffotp' && (
            <View style={s.walkInForm}>
              <Text style={s.walkInFormTitle}>{t('guardScan.staffTitle')}</Text>
              <Text style={s.walkInFormSub}>
                Send a one-time password to the resident to verify domestic staff arrival.
              </Text>

              {staffOtpSuccess ? (
                <View style={s.walkInApprovedBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#059669" />
                  <Text style={s.walkInApprovedText}>{t('guardScan.entryConfirmed')}</Text>
                </View>
              ) : null}

              {staffOtpError ? (
                <View style={s.errorBanner}>
                  <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                  <Text style={s.errorBannerText}>{staffOtpError}</Text>
                </View>
              ) : null}

              {!staffOtpSuccess && (
                <>
                  <Text style={s.walkInLabel}>{t('guardScan.staffId')}</Text>
                  <TextInput
                    style={s.walkInInput}
                    placeholder={t('guardScan.staffIdPlaceholder')}
                    keyboardType="numeric"
                    placeholderTextColor={COLORS.textMuted}
                    value={staffIdInput}
                    onChangeText={setStaffIdInput}
                    editable={!staffOtpSent}
                  />

                  {!staffOtpSent ? (
                    <TouchableOpacity
                      style={[s.walkInSubmitBtn, { backgroundColor: '#7C3AED' }, staffOtpLoading && { opacity: 0.7 }]}
                      onPress={handleStaffRequestOtp}
                      disabled={staffOtpLoading}
                    >
                      {staffOtpLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <><Ionicons name="send" size={16} color="#fff" /><Text style={s.walkInSubmitBtnText}>{t('guardScan.sendOtp')}</Text></>
                      }
                    </TouchableOpacity>
                  ) : (
                    <>
                      <View style={[s.walkInPendingRow, { backgroundColor: '#EDE9FE' }]}>
                        <Ionicons name="phone-portrait" size={16} color="#7C3AED" />
                        <Text style={[s.walkInPendingText, { color: '#7C3AED' }]}>
                          OTP sent{staffMaskedPhone ? ` to ${staffMaskedPhone}` : ''}. Ask resident for the code.
                        </Text>
                      </View>
                      <Text style={s.walkInLabel}>{t('guardScan.enterOtp')}</Text>
                      <TextInput
                        style={[s.walkInInput, { fontSize: 22, letterSpacing: 8, textAlign: 'center', fontWeight: '800' }]}
                        placeholder="● ● ● ●"
                        keyboardType="number-pad"
                        maxLength={6}
                        placeholderTextColor={COLORS.textMuted}
                        value={staffOtpInput}
                        onChangeText={setStaffOtpInput}
                      />
                      <TouchableOpacity
                        style={[s.walkInSubmitBtn, { backgroundColor: '#059669' }, staffOtpLoading && { opacity: 0.7 }]}
                        onPress={handleStaffVerifyOtp}
                        disabled={staffOtpLoading}
                      >
                        {staffOtpLoading
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <><Ionicons name="checkmark-done" size={16} color="#fff" /><Text style={s.walkInSubmitBtnText}>{t('guardScan.verifyAllow')}</Text></>
                        }
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}

              <TouchableOpacity style={s.walkInCancelBtn} onPress={resetStaffOtp}>
                <Text style={s.walkInCancelBtnText}>{staffOtpSuccess ? t('guardScan.newRequest') : t('guardScan.cancel')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Delivery OTP flow */}
          {mode === 'deliveryotp' && (
            <View style={s.walkInForm}>
              <Text style={s.walkInFormTitle}>{t('guardScan.deliveryTitle')}</Text>
              <Text style={s.walkInFormSub}>
                Send a one-time password to the resident to confirm delivery arrival.
              </Text>

              {deliveryOtpSuccess ? (
                <View style={s.walkInApprovedBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#059669" />
                  <Text style={s.walkInApprovedText}>{t('guardScan.deliveryConfirmed')}</Text>
                </View>
              ) : null}

              {deliveryOtpError ? (
                <View style={s.errorBanner}>
                  <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                  <Text style={s.errorBannerText}>{deliveryOtpError}</Text>
                </View>
              ) : null}

              {!deliveryOtpSuccess && (
                <>
                  <Text style={s.walkInLabel}>{t('guardScan.flatNumber')}</Text>
                  <TextInput
                    style={s.walkInInput}
                    placeholder={t('guardScan.flatPlaceholder')}
                    autoCapitalize="characters"
                    placeholderTextColor={COLORS.textMuted}
                    value={deliveryFlat}
                    onChangeText={setDeliveryFlat}
                    editable={!deliveryOtpSent}
                  />

                  <Text style={s.walkInLabel}>{t('guardScan.deliveryCompany')}</Text>
                  <View style={s.companyChipRow}>
                    {['Swiggy', 'Zomato', 'Amazon', 'Blinkit', 'Zepto', 'Other'].map(c => (
                      <TouchableOpacity
                        key={c}
                        style={[s.companyChip, deliveryCompany === c && s.companyChipActive, deliveryOtpSent && { opacity: 0.5 }]}
                        onPress={() => !deliveryOtpSent && setDeliveryCompany(c)}
                        disabled={deliveryOtpSent}
                      >
                        <Text style={[s.companyChipText, deliveryCompany === c && s.companyChipTextActive]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {!deliveryOtpSent ? (
                    <TouchableOpacity
                      style={[s.walkInSubmitBtn, { backgroundColor: '#D97706' }, deliveryOtpLoading && { opacity: 0.7 }]}
                      onPress={handleDeliverySendOtp}
                      disabled={deliveryOtpLoading}
                    >
                      {deliveryOtpLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <><Ionicons name="send" size={16} color="#fff" /><Text style={s.walkInSubmitBtnText}>{t('guardScan.sendOtp')}</Text></>
                      }
                    </TouchableOpacity>
                  ) : (
                    <>
                      <View style={[s.walkInPendingRow, { backgroundColor: '#FEF3C7' }]}>
                        <Ionicons name="phone-portrait" size={16} color="#D97706" />
                        <Text style={[s.walkInPendingText, { color: '#D97706' }]}>
                          OTP sent{deliveryMaskedPhone ? ` to ${deliveryMaskedPhone}` : ''}. Ask resident for the code.
                        </Text>
                      </View>
                      <Text style={s.walkInLabel}>{t('guardScan.enterOtp')}</Text>
                      <TextInput
                        style={[s.walkInInput, { fontSize: 22, letterSpacing: 8, textAlign: 'center', fontWeight: '800' }]}
                        placeholder="● ● ● ●"
                        keyboardType="number-pad"
                        maxLength={6}
                        placeholderTextColor={COLORS.textMuted}
                        value={deliveryOtpInput}
                        onChangeText={setDeliveryOtpInput}
                      />
                      <TouchableOpacity
                        style={[s.walkInSubmitBtn, { backgroundColor: '#059669' }, deliveryOtpLoading && { opacity: 0.7 }]}
                        onPress={handleDeliveryVerifyOtp}
                        disabled={deliveryOtpLoading}
                      >
                        {deliveryOtpLoading
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <><Ionicons name="checkmark-done" size={16} color="#fff" /><Text style={s.walkInSubmitBtnText}>{t('guardScan.verifyAllow')}</Text></>
                        }
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}

              <TouchableOpacity style={s.walkInCancelBtn} onPress={resetDeliveryOtp}>
                <Text style={s.walkInCancelBtnText}>{deliveryOtpSuccess ? t('guardScan.newDelivery') : t('guardScan.cancel')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Lookup error */}
          {lookupError ? (
            <View style={s.errorBanner}>
              <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
              <Text style={s.errorBannerText}>{lookupError}</Text>
            </View>
          ) : null}

          {/* Result card */}
          {result && statusMeta && (
            <View style={[s.resultCard, { borderColor: statusMeta.color + '40' }]}>
              {/* Status banner */}
              <View style={[s.statusBanner, { backgroundColor: statusMeta.bg }]}>
                <Ionicons name={statusMeta.icon} size={16} color={statusMeta.color} />
                <Text style={[s.statusBannerText, { color: statusMeta.color }]}>{t(statusMeta.label)}</Text>
                <Text style={s.passCodeChip}>{result.passCode}</Text>
              </View>

              {/* Visitor identity */}
              <View style={s.visitorRow}>
                <View style={[s.visitorAvatar, { backgroundColor: statusMeta.bg }]}>
                  <Ionicons name={typeIcon} size={26} color={statusMeta.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.visitorName}>{result.visitorName}</Text>
                  <Text style={s.visitorType}>{[result.passType, result.purpose].filter(Boolean).join(' · ')}</Text>
                </View>
              </View>

              {/* Details grid */}
              <View style={s.detailGrid}>
                {result.flatNumber && (
                  <DetailCell icon="home-outline" label={t('guardScan.flat')} value={result.flatNumber} />
                )}
                {result.vehicleNumber && (
                  <DetailCell icon="car-outline" label={t('guardScan.vehicle')} value={result.vehicleNumber} />
                )}
                {result.residentName && (
                  <DetailCell icon="person-circle-outline" label={t('guardScan.resident')} value={result.residentName} />
                )}
                {result.expectedAt && (
                  <DetailCell icon="time-outline" label={t('guardScan.expected')}
                    value={new Date(result.expectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} />
                )}
                {result.checkedInAt && (
                  <DetailCell icon="enter-outline" label={t('guardScan.entered')}
                    value={new Date(result.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} />
                )}
                {result.gateIn && (
                  <DetailCell icon="location-outline" label={t('guardScan.gate')} value={result.gateIn} />
                )}
              </View>

              {/* Terminal states — info only */}
              {isTerminal && (
                <View style={s.terminalNote}>
                  <Ionicons name="information-circle-outline" size={15} color={COLORS.textMuted} />
                  <Text style={s.terminalNoteText}>
                    {result.status === 'CHECKED_OUT' && t('guardScan.alreadyDeparted')}
                    {(result.status === 'DENIED' || result.status === 'REJECTED') && t('guardScan.passDenied')}
                    {result.status === 'EXPIRED' && t('guardScan.passExpired')}
                  </Text>
                </View>
              )}

              {result.groupInvite && (
                <View style={s.actionRow}>
                  <TouchableOpacity
                    style={s.checkInBtn}
                    onPress={() => router.push({ pathname: '/guard/gate-tools', params: { groupCode: result.passCode } })}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="people" size={18} color="#fff" />
                    <Text style={s.checkInBtnText}>{t('guardOffline.openGroup')}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {result.waitingToSend && (
                <View style={s.terminalNote}>
                  <Ionicons name="cloud-upload-outline" size={15} color={COLORS.textMuted} />
                  <Text style={s.terminalNoteText}>{t('guardOffline.savedOnTablet')}</Text>
                </View>
              )}

              {/* Action error */}
              {actionError ? (
                <View style={s.errorBanner}>
                  <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
                  <Text style={s.errorBannerText}>{actionError}</Text>
                </View>
              ) : null}

              {/* Actions */}
              {(canCheckIn || canCheckOut || canDeny) && (
                <View style={s.actionRow}>
                  {canDeny && (
                    <TouchableOpacity
                      style={s.denyBtn}
                      onPress={handleDeny}
                      disabled={actionLoading}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="close-circle" size={18} color="#DC2626" />
                      <Text style={s.denyBtnText}>{t('guardScan.deny')}</Text>
                    </TouchableOpacity>
                  )}
                  {canCheckIn && (
                    <TouchableOpacity
                      style={[s.checkInBtn, actionLoading && { opacity: 0.7 }]}
                      onPress={handleCheckIn}
                      disabled={actionLoading}
                      activeOpacity={0.85}
                    >
                      {actionLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <>
                            <Ionicons name="camera" size={18} color="#fff" />
                            <Text style={s.checkInBtnText}>{t('guardScan.checkInPhoto')}</Text>
                          </>
                      }
                    </TouchableOpacity>
                  )}
                  {canCheckOut && (
                    <TouchableOpacity
                      style={[s.checkOutBtn, actionLoading && { opacity: 0.7 }]}
                      onPress={handleCheckOut}
                      disabled={actionLoading}
                      activeOpacity={0.85}
                    >
                      {actionLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <>
                            <Ionicons name="exit-outline" size={18} color={GUARD_COLORS.accent} />
                            <Text style={s.checkOutBtnText}>{t('guardScan.checkOut')}</Text>
                          </>
                      }
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Session scan history */}
          {history.length > 0 && (
            <View style={s.historyBlock}>
              <Text style={s.historyTitle}>{t('guardScan.thisSession')}</Text>
              {history.map((rec, i) => (
                <View key={i} style={s.historyRow}>
                  <View style={[s.historyDot, { backgroundColor: rec.ok ? '#059669' : '#DC2626' }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.historyName} numberOfLines={1}>{rec.visitorName}</Text>
                    <Text style={s.historyCode}>{rec.code}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.historyAction, { color: rec.ok ? '#059669' : '#DC2626' }]}>{rec.action}</Text>
                    <Text style={s.historyTime}>{fmt(rec.time)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={confirmDenyVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setConfirmDenyVisible(false)}
      >
        <TouchableOpacity style={s.modalOverlay} onPress={() => setConfirmDenyVisible(false)} activeOpacity={1} />
        <View style={s.confirmSheet}>
          <View style={s.sheetHandle} />
          <Text style={s.confirmTitle}>{t('guardScan.denyEntry')}</Text>
          <Text style={s.confirmMsg}>{t('guardScan.turnAway', { name: result?.visitorName ?? t('guardScan.thisVisitor') })}</Text>
          <TouchableOpacity style={s.confirmDangerBtn} onPress={doDeny}>
            <Text style={s.confirmDangerBtnText}>{t('guardScan.denyEntry')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.confirmCancelBtn} onPress={() => setConfirmDenyVisible(false)}>
            <Text style={s.confirmCancelBtnText}>{t('guardScan.cancel')}</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailCell({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={s.detailCell}>
      <Ionicons name={icon} size={13} color={COLORS.textMuted} />
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  clearBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: GUARD_COLORS.accentLight, borderRadius: RADIUS.full,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  clearBtnText: { fontSize: 13, fontWeight: '700', color: GUARD_COLORS.accent },

  toggle: {
    backgroundColor: COLORS.surfaceAlt, margin: SPACING.md,
    borderRadius: RADIUS.lg, padding: 3,
    borderWidth: 1, borderColor: COLORS.border, gap: 3,
  },
  toggleRow: { flexDirection: 'row', gap: 3 },
  toggleBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingVertical: 9, borderRadius: RADIUS.md,
  },
  toggleBtnActive: { backgroundColor: GUARD_COLORS.accent, ...SHADOWS.sm },
  toggleText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  toggleTextActive: { color: '#fff', fontWeight: '700' },

  scroll: { padding: SPACING.md, gap: SPACING.md },

  // Camera
  cameraBlock: { gap: SPACING.sm },
  cameraWrap: { borderRadius: RADIUS.xl, overflow: 'hidden', height: 300, position: 'relative' },
  camera: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  frameOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  frameBorder: {
    width: 200, height: 200,
    position: 'relative',
  },
  corner: {
    position: 'absolute', width: 24, height: 24,
    borderColor: '#fff', borderWidth: 3,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 4 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 4 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 4 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 4 },
  frameHint: {
    color: '#fff', fontSize: 12, fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6,
  },
  torchBtn: {
    position: 'absolute', top: 12, right: 12, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.78)', borderRadius: RADIUS.full,
    paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  torchBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  cameraLoading: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  cameraLoadingText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  // Permission
  permissionBlock: {
    height: 260, backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  permissionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  permissionSub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', paddingHorizontal: 24 },
  permissionBtn: {
    marginTop: 8, backgroundColor: GUARD_COLORS.accent,
    borderRadius: RADIUS.lg, paddingVertical: 12, paddingHorizontal: 24, ...SHADOWS.sm,
  },
  permissionBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  // Manual entry
  manualBlock: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    padding: SPACING.lg, gap: 10,
    borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  manualLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  manualInput: {
    borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md, paddingVertical: 13,
    fontSize: 17, fontWeight: '700', color: COLORS.text,
    fontFamily: 'monospace', letterSpacing: 2, textAlign: 'center',
    backgroundColor: '#F8FAFC',
  },
  verifyBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: GUARD_COLORS.accent, borderRadius: RADIUS.lg, paddingVertical: 13, ...SHADOWS.sm,
  },
  verifyBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },

  // Result card
  resultCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    overflow: 'hidden', borderWidth: 1.5,
    ...SHADOWS.md,
  },
  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: SPACING.lg, paddingVertical: 10,
  },
  statusBannerText: { flex: 1, fontSize: 13, fontWeight: '800' },
  passCodeChip: {
    fontSize: 11, fontWeight: '700', color: COLORS.textMuted,
    fontFamily: 'monospace', letterSpacing: 1.5,
  },
  visitorRow: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  visitorAvatar: {
    width: 54, height: 54, borderRadius: 27,
    alignItems: 'center', justifyContent: 'center',
  },
  visitorName: { fontSize: 18, fontWeight: '800', color: COLORS.text, letterSpacing: -0.2 },
  visitorType: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  detailGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingHorizontal: SPACING.md, paddingBottom: SPACING.md, gap: 8,
    borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: SPACING.sm,
  },
  detailCell: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#F8FAFC', borderRadius: RADIUS.sm,
    paddingHorizontal: 8, paddingVertical: 5,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  detailLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: '600' },
  detailValue: { fontSize: 11, fontWeight: '700', color: COLORS.text, maxWidth: 100 },
  terminalNote: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md,
  },
  terminalNoteText: { flex: 1, fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  actionRow: {
    flexDirection: 'row', gap: SPACING.sm, padding: SPACING.md,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  denyBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingVertical: 13, borderRadius: RADIUS.md,
    backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FECACA',
  },
  denyBtnText: { fontSize: 14, fontWeight: '800', color: '#DC2626' },
  checkInBtn: {
    flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 13, borderRadius: RADIUS.md, backgroundColor: '#059669', ...SHADOWS.sm,
  },
  checkInBtnText: { fontSize: 14, fontWeight: '800', color: '#fff' },
  checkOutBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 13, borderRadius: RADIUS.md,
    borderWidth: 1.5, borderColor: GUARD_COLORS.accent,
  },
  checkOutBtnText: { fontSize: 14, fontWeight: '800', color: GUARD_COLORS.accent },

  // History
  historyBlock: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl,
    padding: SPACING.lg, gap: 10,
    borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  historyTitle: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  historyDot: { width: 8, height: 8, borderRadius: 4 },
  historyName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  historyCode: { fontSize: 10, color: COLORS.textMuted, fontFamily: 'monospace', marginTop: 1 },
  historyAction: { fontSize: 12, fontWeight: '700' },
  historyTime: { fontSize: 10, color: COLORS.textMuted, marginTop: 1 },

  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: COLORS.errorLight, borderRadius: RADIUS.md,
    padding: 10, borderWidth: 1, borderColor: COLORS.error + '40',
  },
  errorBannerText: { flex: 1, fontSize: 13, color: COLORS.error, lineHeight: 18 },

  modalOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  confirmSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: COLORS.surface, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg, paddingBottom: 32, gap: 12,
  },
  sheetHandle: {
    width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border,
    alignSelf: 'center', marginBottom: 8,
  },
  confirmTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  confirmMsg: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 20 },
  confirmDangerBtn: {
    backgroundColor: COLORS.error,
    borderRadius: RADIUS.lg, paddingVertical: 14,
    alignItems: 'center',
  },
  confirmDangerBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  confirmCancelBtn: {
    borderRadius: RADIUS.lg, paddingVertical: 14,
    alignItems: 'center', backgroundColor: '#F1F5F9',
  },
  confirmCancelBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.textSecondary },

  // Walk-in approval flow
  walkInForm: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, gap: 4, ...SHADOWS.sm,
  },
  walkInFormTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 2 },
  walkInFormSub: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  walkInLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4, marginTop: 6 },
  walkInInput: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md,
    padding: 11, fontSize: 14, color: COLORS.text, backgroundColor: COLORS.background,
  },
  walkInSubmitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: '#059669', borderRadius: RADIUS.lg, paddingVertical: 14, marginTop: 10,
  },
  walkInSubmitBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },

  walkInWaitCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, gap: 10, ...SHADOWS.sm,
  },
  walkInApprovedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#D1FAE5', borderRadius: RADIUS.md, padding: 10,
  },
  walkInApprovedText: { fontSize: 14, fontWeight: '700', color: '#059669', flex: 1 },
  walkInDeniedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEE2E2', borderRadius: RADIUS.md, padding: 10,
  },
  walkInDeniedText: { fontSize: 14, fontWeight: '700', color: '#DC2626', flex: 1 },
  walkInPendingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#D1FAE5', borderRadius: RADIUS.md, padding: 10,
  },
  walkInPendingText: { fontSize: 13, fontWeight: '600', color: '#059669' },
  walkInVisitorInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  walkInCheckInBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: GUARD_COLORS.accent, borderRadius: RADIUS.lg, paddingVertical: 13,
  },
  walkInCheckInBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  walkInCancelBtn: { alignItems: 'center', paddingVertical: 10 },
  walkInCancelBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },

  companyChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 4 },
  companyChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.full,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: COLORS.border,
  },
  companyChipActive: { backgroundColor: '#D97706', borderColor: '#D97706' },
  companyChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  companyChipTextActive: { color: '#fff', fontWeight: '700' },
});
