import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import {
  biometricAccessService,
  type KioskAttendanceResult,
  type KioskPunchType,
  type MobileAttestationCredentials,
  type VerifierStatus,
} from '@/services/biometricAccessService';

const DEFAULT_TURNSTILE = 'TS-GATE-NORTH-01';

export default function MobileFaceKioskScreen() {
  const router = useRouter();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [punchMode, setPunchMode] = useState<KioskPunchType>('CLOCK_IN');
  const [turnstileId, setTurnstileId] = useState<string>(DEFAULT_TURNSTILE);
  const [offlineCount, setOfflineCount] = useState<number>(0);
  const [verifierStatus, setVerifierStatus] = useState<VerifierStatus>({ configured: false, engine: 'CHECKING' });
  const [attestation, setAttestation] = useState<MobileAttestationCredentials | null>(null);
  const [scanning, setScanning] = useState<boolean>(false);
  const [autoScan, setAutoScan] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<KioskAttendanceResult | null>(null);

  // Admin PIN modal
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [provisioning, setProvisioning] = useState<boolean>(false);

  const isArmed =
    verifierStatus.configured &&
    Boolean(attestation) &&
    attestation?.turnstileIdentifier === turnstileId;

  useEffect(() => {
    refreshQueue();
    biometricAccessService.getVerifierStatus().then(setVerifierStatus);
    biometricAccessService.getStoredAttestation().then((creds) => {
      setAttestation(creds);
      if (creds?.turnstileIdentifier) setTurnstileId(creds.turnstileIdentifier);
    });

    const autoSyncInterval = setInterval(async () => {
      try {
        const queue = await biometricAccessService.getOfflinePunches();
        if (queue.some((p) => !p.synced)) {
          await biometricAccessService.syncOfflinePunches();
          refreshQueue();
        }
      } catch {
        // Silent retry
      }
    }, 30000);

    return () => clearInterval(autoSyncInterval);
  }, []);

  useEffect(() => {
    if (isArmed && !permission?.granted) {
      void requestPermission();
    }
  }, [isArmed, permission]);

  const refreshQueue = async () => {
    const punches = await biometricAccessService.getOfflinePunches();
    setOfflineCount(punches.filter((p) => !p.synced).length);
  };

  const handleTriggerPunch = async () => {
    if (!isArmed || !attestation) {
      Alert.alert(
        'Biometric verification unavailable',
        'A trusted face verifier and terminal attestation are required. Provision this device under Admin PIN.',
      );
      return;
    }
    if (!permission?.granted || !cameraRef.current) {
      await requestPermission();
      return;
    }
    if (scanning) return;

    setScanning(true);
    let capturedBase64 = '';
    const capturedTsRaw = new Date().toISOString();
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.65, base64: true });
      if (!photo?.base64) {
        throw new Error('Could not capture camera image.');
      }
      capturedBase64 = photo.base64;
      const sig = await biometricAccessService.signImageCapture(
        attestation,
        turnstileId,
        capturedTsRaw,
        capturedBase64,
      );
      const res = await biometricAccessService.recordKioskAttendance({
        turnstileIdentifier: turnstileId,
        faceImageBase64: capturedBase64,
        punchType: punchMode,
        deviceTimestampRaw: capturedTsRaw,
        deviceId: attestation.deviceId,
        deviceSignature: sig,
      });
      setLastResult(res);
      if (!autoScan) {
        Alert.alert(res.decision, res.reason || 'Processed');
      }
    } catch {
      if (capturedBase64 && attestation) {
        const punchId = `mob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const sig = await biometricAccessService.signOfflineRecord(
          attestation,
          turnstileId,
          punchId,
          capturedTsRaw,
          capturedBase64,
        );
        await biometricAccessService.saveOfflinePunch({
          id: punchId,
          turnstileIdentifier: turnstileId,
          punchType: punchMode,
          faceImageBase64: capturedBase64,
          timestamp: capturedTsRaw,
          deviceId: attestation.deviceId,
          deviceSignature: sig,
          synced: false,
        });
        await refreshQueue();
        if (!autoScan) {
          Alert.alert('Queued Offline', 'Server unreachable; signed punch cached for auto-sync.');
        }
      } else {
        Alert.alert('Verification failed', 'Unable to capture and sign attendance right now.');
      }
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (!autoScan || !isArmed || !permission?.granted) return;
    const id = setInterval(() => {
      if (!scanning) {
        void handleTriggerPunch();
      }
    }, 4000);
    return () => clearInterval(id);
  }, [autoScan, isArmed, permission?.granted, scanning]);

  const handleSyncPunches = async () => {
    const res = await biometricAccessService.syncOfflinePunches();
    refreshQueue();
    Alert.alert('Offline Sync', `${res.synced} accepted; ${res.failed} remain pending because the server did not confirm them.`);
  };

  const handleProvisionDevice = async () => {
    setProvisioning(true);
    try {
      const creds = await biometricAccessService.attestKioskDevice(turnstileId, 'Mobile Tablet Kiosk');
      setAttestation(creds);
      setPinModalOpen(false);
      setPinInput('');
      Alert.alert('Kiosk Provisioned', `Attested as ${creds.deviceId} for ${creds.turnstileIdentifier}`);
    } catch (err) {
      Alert.alert('Provisioning failed', err instanceof Error ? err.message : 'Could not attest device.');
    } finally {
      setProvisioning(false);
    }
  };

  const handleVerifyPin = () => {
    if (pinInput === '1234') {
      Alert.alert('Kiosk Admin', 'Choose action', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Exit Kiosk', onPress: () => { setPinModalOpen(false); setPinInput(''); router.back(); } },
        { text: 'Provision Tablet', onPress: () => { void handleProvisionDevice(); } },
      ]);
    } else {
      Alert.alert('Error', 'Invalid Admin Security PIN.');
    }
  };

  return (
    <View style={s.container}>
      <StatusBar hidden />

      {isArmed && permission?.granted ? (
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="front" />
      ) : (
        <View style={[StyleSheet.absoluteFill, s.cameraFallback]}>
          <Ionicons name="lock-closed" size={64} color="#F59E0B" />
          <Text style={s.cameraFallbackText}>
            {verifierStatus.configured ? 'Terminal Not Attested' : 'Biometric access is disabled'}
          </Text>
        </View>
      )}

      <View style={s.vignette} pointerEvents="none" />

      <SafeAreaView style={s.topBar} edges={['top']}>
        <View style={s.headerLeft}>
          <View style={s.iconBadge}>
            <Ionicons name="scan-circle" size={24} color={isArmed ? '#10B981' : '#F59E0B'} />
          </View>
          <View>
            <Text style={s.kioskTitle}>Face Access Kiosk</Text>
            <Text style={s.kioskSub}>
              {isArmed ? `${turnstileId} · ${verifierStatus.engine}` : 'Trusted verifier / attestation required'}
            </Text>
          </View>
        </View>

        <View style={s.headerRight}>
          <View style={s.modePill}>
            <TouchableOpacity
              style={[s.modeBtn, punchMode === 'CLOCK_IN' && s.modeBtnActiveIn]}
              onPress={() => setPunchMode('CLOCK_IN')}
            >
              <Text style={[s.modeBtnText, punchMode === 'CLOCK_IN' && s.modeBtnTextActive]}>Clock In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.modeBtn, punchMode === 'CLOCK_OUT' && s.modeBtnActiveOut]}
              onPress={() => setPunchMode('CLOCK_OUT')}
            >
              <Text style={[s.modeBtnText, punchMode === 'CLOCK_OUT' && s.modeBtnTextActive]}>Clock Out</Text>
            </TouchableOpacity>
          </View>

          {offlineCount > 0 && (
            <TouchableOpacity style={s.offlineBadge} onPress={handleSyncPunches}>
              <Ionicons name="cloud-offline" size={14} color="#F59E0B" />
              <Text style={s.offlineText}>{offlineCount} Cached</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={s.adminBtn} onPress={() => setPinModalOpen(true)}>
            <Ionicons name="settings-outline" size={18} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={s.centerContainer} pointerEvents="box-none">
        <View style={[s.reticle, isArmed ? s.reticleScanning : s.reticleIdle]}>
          <View style={[s.bracket, s.topLeft]} />
          <View style={[s.bracket, s.topRight]} />
          <View style={[s.bracket, s.bottomLeft]} />
          <View style={[s.bracket, s.bottomRight]} />

          {scanning ? (
            <ActivityIndicator size="large" color="#22D3EE" />
          ) : (
            <Ionicons name={isArmed ? 'scan-outline' : 'lock-closed'} size={64} color={isArmed ? '#22D3EE' : '#F59E0B'} />
          )}
        </View>

        <View style={s.statusPill}>
          <Text style={s.statusPillText}>
            {isArmed
              ? lastResult
                ? `${lastResult.userFullName || 'Subject'}: ${lastResult.decision}`
                : 'Align face inside oval and tap Scan'
              : 'Gate remains locked until trusted verification is configured'}
          </Text>
        </View>
      </View>

      <SafeAreaView style={s.bottomContainer} edges={['bottom']}>
        <View style={s.readyCard}>
          <Text style={s.readyTitle}>
            {isArmed ? 'Server Anti-Spoof & Liveness Active' : 'Biometric verification is unavailable'}
          </Text>
          <Text style={s.readySub}>
            {isArmed
              ? `Signed by attested device ${attestation?.deviceId}`
              : 'Tap gear icon (PIN 1234) after configuring vision service.'}
          </Text>
        </View>
        <View style={s.simBar}>
          <TouchableOpacity
            style={[s.simBtn, isArmed && { backgroundColor: '#059669' }]}
            onPress={handleTriggerPunch}
            disabled={scanning}
          >
            <Text style={s.simBtnText}>
              {isArmed ? (scanning ? 'Verifying...' : `Scan Face (${punchMode.replace('_', ' ')})`) : 'Check verification status'}
            </Text>
          </TouchableOpacity>
          {isArmed && (
            <TouchableOpacity
              style={[s.flipBtn, autoScan && { backgroundColor: '#0284C7' }]}
              onPress={() => setAutoScan((v) => !v)}
            >
              <Text style={s.simBtnText}>{autoScan ? 'Auto: ON' : 'Auto: OFF'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      <Modal visible={pinModalOpen} transparent animationType="fade">
        <View style={s.modalBackdrop}>
          <View style={s.modalContent}>
            <Ionicons name="key" size={32} color="#06B6D4" style={{ alignSelf: 'center', marginBottom: 12 }} />
            <Text style={s.modalTitle}>Admin Terminal PIN</Text>
            <Text style={s.modalSub}>Enter PIN to provision terminal or exit kiosk.</Text>

            <TextInput
              style={s.pinInput}
              value={pinInput}
              onChangeText={setPinInput}
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
              autoFocus
              placeholder="PIN"
              placeholderTextColor="#64748B"
            />

            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setPinModalOpen(false)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmBtn} onPress={handleVerifyPin} disabled={provisioning}>
                <Text style={s.confirmBtnText}>{provisioning ? 'Wait...' : 'Unlock'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  cameraFallback: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A' },
  cameraFallbackText: { color: '#94A3B8', fontSize: 16, marginTop: 12, fontWeight: '600' },
  vignette: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(2, 6, 23, 0.45)',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: { padding: 6, backgroundColor: 'rgba(16, 185, 129, 0.15)', borderRadius: 10 },
  kioskTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  kioskSub: { color: '#94A3B8', fontSize: 11, fontWeight: '500' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modePill: { flexDirection: 'row', backgroundColor: '#1E293B', borderRadius: 8, padding: 2 },
  modeBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  modeBtnActiveIn: { backgroundColor: '#059669' },
  modeBtnActiveOut: { backgroundColor: '#D97706' },
  modeBtnText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  modeBtnTextActive: { color: '#FFF' },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  offlineText: { color: '#F59E0B', fontSize: 11, fontWeight: '600' },
  adminBtn: { padding: 6, backgroundColor: '#1E293B', borderRadius: 8 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  reticle: {
    width: 260,
    height: 360,
    borderRadius: 130,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  reticleIdle: { borderColor: 'rgba(148, 163, 184, 0.5)' },
  reticleScanning: { borderColor: '#22D3EE', shadowColor: '#22D3EE', shadowOpacity: 0.5, shadowRadius: 15 },
  bracket: { position: 'absolute', width: 20, height: 20, borderColor: '#22D3EE' },
  topLeft: { top: 20, left: 30, borderTopWidth: 2, borderLeftWidth: 2 },
  topRight: { top: 20, right: 30, borderTopWidth: 2, borderRightWidth: 2 },
  bottomLeft: { bottom: 20, left: 30, borderBottomWidth: 2, borderLeftWidth: 2 },
  bottomRight: { bottom: 20, right: 30, borderBottomWidth: 2, borderRightWidth: 2 },
  statusPill: {
    marginTop: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statusPillText: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  readyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
  },
  readyTitle: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  readySub: { color: '#64748B', fontSize: 11, textAlign: 'center', marginTop: 2 },
  simBar: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  simBtn: { flex: 1, backgroundColor: '#334155', paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  simBtnText: { color: '#E2E8F0', fontSize: 12, fontWeight: '600' },
  flipBtn: { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#334155', borderRadius: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  modalSub: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  pinInput: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    color: '#FFF',
    fontSize: 22,
    textAlign: 'center',
    letterSpacing: 8,
    paddingVertical: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalActions: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', backgroundColor: '#334155' },
  cancelBtnText: { color: '#E2E8F0', fontWeight: '600' },
  confirmBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', backgroundColor: '#0284C7' },
  confirmBtnText: { color: '#FFF', fontWeight: '700' },
});

