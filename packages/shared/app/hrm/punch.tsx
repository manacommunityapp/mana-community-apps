import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Header } from '@/components/common/Header';
import { hrmService } from '@/services/hrmService';
import { mediaService } from '@/services/mediaService';
import {
  LAST_ORG_KEY, dismissPunch, enqueuePunch, isNetworkError, loadQueue, localDateTime, newPunchId, syncQueue,
  type QueuedPunch,
} from '@/services/hrOfflinePunchQueue';
import { useAuth } from '@/hooks/useAuth';
import { COLORS, SHADOWS, RADIUS, FONTS } from '@/constants/config';

export default function FieldSelfiePunchScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const camera = useRef<CameraView>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [locationStatus, setLocationStatus] = useState<'CHECKING' | 'READY' | 'UNAVAILABLE'>('CHECKING');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const faceCheck = useQuery({ queryKey: ['hrm', 'face-check'], queryFn: hrmService.getFaceCheckStatus });
  const [punchType, setPunchType] = useState<'CLOCK_IN' | 'CLOCK_OUT'>('CLOCK_IN');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [punchSuccess, setPunchSuccess] = useState<{ type: string; time: string; offline?: boolean } | null>(null);
  const [queued, setQueued] = useState<QueuedPunch[]>([]);
  const [syncingNow, setSyncingNow] = useState(false);

  const removePhoto = async (uri: string) => {
    try { new File(uri).delete(); } catch { /* already gone */ }
  };

  const syncOffline = useCallback(async (manual = false) => {
    const pending = await loadQueue();
    setQueued(pending);
    if (pending.every((p) => p.status !== 'PENDING')) return;
    setSyncingNow(true);
    try {
      const out = await syncQueue({
        upload: async (p) => (await mediaService.uploadMedia(
          { uri: p.photoUri, name: `attendance-${p.id}.jpg`, type: 'image/jpeg' },
          { module: 'PROFILE', moduleId: `attendance-${p.orgId}`, communityId: p.communityId },
        )).id,
        readBase64: async (uri) => { try { return await new File(uri).base64(); } catch { return undefined; } },
        checkIn: (orgId, body) => hrmService.checkIn(orgId, body as any),
        checkOut: (orgId, body) => hrmService.checkOut(orgId, body as any),
        removePhoto,
      });
      if (manual && out.waiting > 0) {
        Alert.alert('Still offline', 'Your saved punches will be sent when you have a connection.');
      } else if (out.synced > 0) {
        Alert.alert('Attendance sent', `${out.synced} saved punch${out.synced === 1 ? '' : 'es'} recorded with the time you made them.`);
      }
    } finally {
      setQueued(await loadQueue());
      setSyncingNow(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void syncOffline(); }, [syncOffline]));

  useEffect(() => {
    initPermissionsAndLocation();
  }, []);

  const initPermissionsAndLocation = async () => {
    if (!cameraPermission?.granted) {
      await requestCameraPermission();
    }
    setLocationStatus('CHECKING');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationStatus('UNAVAILABLE');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy });
      setLocationStatus('READY');
    } catch {
      // Never substitute a made-up position: attendance needs a real one.
      setLocationStatus('UNAVAILABLE');
    }
  };

  const handlePunch = async () => {
    if (!coords) {
      Alert.alert('Location required', 'Your location could not be read. Allow location access and try again.');
      return;
    }
    if (!cameraPermission?.granted || !camera.current) {
      Alert.alert('Camera required', 'Allow camera access to take your attendance selfie.');
      return;
    }
    if (!user?.communityId) {
      Alert.alert('Attendance', 'Your community is not configured yet.');
      return;
    }

    setSubmitting(true);
    const madeAt = new Date();
    let photo: { uri: string; base64?: string } | undefined;
    let orgId: number | undefined;
    try {
      photo = await camera.current.takePictureAsync({ quality: 0.5, base64: true });
      if (!photo?.uri) {
        throw new Error('The selfie could not be captured. Please try again.');
      }
      const [organization] = await hrmService.getMyOrganizations();
      if (!organization) {
        throw new Error('You are not set up as an employee of any organisation.');
      }
      orgId = organization.id;
      AsyncStorage.setItem(LAST_ORG_KEY, String(organization.id)).catch(() => undefined);
      const media = await mediaService.uploadMedia(
        { uri: photo.uri, name: `attendance-${Date.now()}.jpg`, type: 'image/jpeg' },
        { module: 'PROFILE', moduleId: `attendance-${organization.id}`, communityId: user.communityId },
      );
      const record = {
        latitude: coords.lat,
        longitude: coords.lng,
        source: 'SELFIE',
        selfieMediaId: media.id,
        selfieBase64: photo.base64,
      };
      if (punchType === 'CLOCK_IN') {
        await hrmService.checkIn(organization.id, record);
      } else {
        await hrmService.checkOut(organization.id, record);
      }
      setPunchSuccess({
        type: punchType,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err) {
      if (isNetworkError(err) && photo?.uri) {
        // No connection: keep the punch on the phone with the time it was made, and send it later.
        try {
          const savedOrg = orgId ?? Number(await AsyncStorage.getItem(LAST_ORG_KEY));
          if (!savedOrg) throw new Error('Check in online once so this phone knows your organisation.');
          const id = newPunchId();
          const dir = new Directory(Paths.document, 'hrm-offline-punches');
          if (!dir.exists) dir.create();
          const kept = new File(dir, `${id}.jpg`);
          new File(photo.uri).copy(kept);
          setQueued(await enqueuePunch({
            id, orgId: savedOrg, communityId: user.communityId, type: punchType,
            capturedAt: localDateTime(madeAt), latitude: coords.lat, longitude: coords.lng, photoUri: kept.uri,
          }));
          setPunchSuccess({
            type: punchType,
            time: madeAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            offline: true,
          });
        } catch (saveErr) {
          Alert.alert('Attendance not recorded', saveErr instanceof Error ? saveErr.message : 'Please try again.');
        }
      } else {
        Alert.alert('Attendance not recorded', err instanceof Error ? err.message : 'Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header
        title="Field Staff Attendance"
        subtitle="Selfie and location attendance"
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={s.content}>
        {faceCheck.data?.faceCheckOn && !faceCheck.data.faceRegistered && (
          <TouchableOpacity style={s.faceBanner} onPress={() => router.push('/hrm/face-setup' as any)}>
            <Ionicons name="person-circle-outline" size={22} color="#B45309" />
            <Text style={s.faceBannerText}>Register your face so your check-in selfie can be confirmed. Tap to set up.</Text>
          </TouchableOpacity>
        )}
        {queued.length > 0 && (
          <View style={s.offlineCard}>
            <View style={s.offlineHeader}>
              <Ionicons name="cloud-offline-outline" size={18} color="#B45309" />
              <Text style={s.offlineTitle}>
                {queued.filter((p) => p.status === 'PENDING').length} punch(es) saved on this phone
              </Text>
              <TouchableOpacity onPress={() => syncOffline(true)} disabled={syncingNow} accessibilityRole="button">
                {syncingNow ? <ActivityIndicator size="small" color="#B45309" /> : <Text style={s.offlineSync}>Send now</Text>}
              </TouchableOpacity>
            </View>
            {queued.map((p) => (
              <View key={p.id} style={s.offlineRow}>
                <Text style={s.offlineRowText}>
                  {p.type === 'CLOCK_IN' ? 'In' : 'Out'} · {p.capturedAt.slice(0, 16).replace('T', ' ')}
                  {p.status === 'FAILED' ? ` · Not accepted: ${p.error}` : ' · waiting for a connection'}
                </Text>
                {p.status === 'FAILED' && (
                  <TouchableOpacity onPress={async () => setQueued(await dismissPunch(p.id, removePhoto))}>
                    <Text style={s.offlineSync}>Dismiss</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
        {/* Location Status Card */}
        <TouchableOpacity style={s.geofenceCard} onPress={initPermissionsAndLocation}>
          <View style={s.geofenceIconGroup}>
            <View
              style={[
                s.geofenceIndicator,
                locationStatus === 'READY'
                  ? s.indicatorGreen
                  : locationStatus === 'UNAVAILABLE'
                  ? s.indicatorRed
                  : s.indicatorAmber,
              ]}
            >
              <Ionicons
                name={locationStatus === 'READY' ? 'location' : 'location-outline'}
                size={22}
                color={locationStatus === 'READY' ? '#10B981' : '#EF4444'}
              />
            </View>
            <View>
              <Text style={s.geofenceTitle}>Your location</Text>
              <Text style={s.geofenceSub}>
                {locationStatus === 'READY'
                  ? `Captured${coords?.accuracy ? ` (within ${Math.round(coords.accuracy)}m)` : ''}`
                  : locationStatus === 'UNAVAILABLE'
                  ? 'Not available. Tap to retry.'
                  : 'Reading GPS...'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Mode Selector */}
        <View style={s.punchTypePill}>
          <TouchableOpacity
            style={[s.typeBtn, punchType === 'CLOCK_IN' && s.typeBtnActiveIn]}
            onPress={() => setPunchType('CLOCK_IN')}
          >
            <Text style={[s.typeBtnText, punchType === 'CLOCK_IN' && s.typeBtnTextActive]}>Clock In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.typeBtn, punchType === 'CLOCK_OUT' && s.typeBtnActiveOut]}
            onPress={() => setPunchType('CLOCK_OUT')}
          >
            <Text style={[s.typeBtnText, punchType === 'CLOCK_OUT' && s.typeBtnTextActive]}>Clock Out</Text>
          </TouchableOpacity>
        </View>

        {/* Live Selfie Camera Frame */}
        <View style={s.cameraWrapper}>
          {cameraPermission?.granted ? (
            <CameraView ref={camera} style={s.camera} facing="front">
              <View style={s.cameraOverlay}>
                <View style={s.selfieReticle}>
                  <Ionicons name="scan-outline" size={48} color="#22D3EE" />
                </View>
                <Text style={s.selfiePrompt}>Keep your face inside the frame</Text>
              </View>
            </CameraView>
          ) : (
            <View style={s.cameraFallback}>
              <Ionicons name="person-circle" size={80} color="#94A3B8" />
              <Text style={s.fallbackText}>Camera access is needed for the selfie</Text>
            </View>
          )}
        </View>

        {/* Submission Button */}
        <TouchableOpacity
          style={[s.punchActionBtn, punchType === 'CLOCK_IN' ? s.btnGreen : s.btnAmber]}
          onPress={handlePunch}
          disabled={submitting || locationStatus !== 'READY' || !cameraPermission?.granted}
        >
          {submitting ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={s.punchActionBtnText}>
              {punchType === 'CLOCK_IN' ? 'Confirm Clock-In (Selfie + GPS)' : 'Confirm Clock-Out'}
            </Text>
          )}
        </TouchableOpacity>

        {punchSuccess && (
          <View style={s.successCard}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <View style={{ marginLeft: 10 }}>
              <Text style={s.successTitle}>{punchSuccess.offline ? 'Saved on this phone' : 'Attendance recorded'}</Text>
              <Text style={s.successSub}>
                {punchSuccess.type.replace('_', ' ')} at {punchSuccess.time}
                {punchSuccess.offline ? '. It will be sent with this time when you are back online.' : ''}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  offlineCard: { padding: 12, borderRadius: 12, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', marginBottom: 12, gap: 6 },
  offlineHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offlineTitle: { flex: 1, color: '#78350F', fontSize: 13, fontWeight: '600' },
  offlineSync: { color: '#B45309', fontSize: 13, fontWeight: '700' },
  offlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offlineRowText: { flex: 1, color: '#92400E', fontSize: 12 },
  faceBanner: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D' },
  faceBannerText: { flex: 1, color: '#78350F', fontSize: 13 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  geofenceCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.sm,
  },
  geofenceIconGroup: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  geofenceIndicator: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  indicatorGreen: { backgroundColor: '#D1FAE5' },
  indicatorRed: { backgroundColor: '#FEE2E2' },
  indicatorAmber: { backgroundColor: '#FEF3C7' },
  geofenceTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  geofenceSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  punchTypePill: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  typeBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  typeBtnActiveIn: { backgroundColor: '#059669' },
  typeBtnActiveOut: { backgroundColor: '#D97706' },
  typeBtnText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  typeBtnTextActive: { color: '#FFF' },
  cameraWrapper: {
    height: 320,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#CBD5E1',
  },
  camera: { flex: 1 },
  cameraOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  selfieReticle: {
    width: 180,
    height: 220,
    borderRadius: 90,
    borderWidth: 2,
    borderColor: '#22D3EE',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selfiePrompt: { color: '#FFF', fontSize: 12, fontWeight: '600', marginTop: 14 },
  cameraFallback: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#E2E8F0' },
  fallbackText: { color: '#64748B', fontSize: 13, fontWeight: '600', marginTop: 8 },
  punchActionBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    ...SHADOWS.md,
  },
  btnGreen: { backgroundColor: '#059669' },
  btnAmber: { backgroundColor: '#D97706' },
  punchActionBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    padding: 14,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  successTitle: { fontSize: 13, fontWeight: '700', color: '#065F46' },
  successSub: { fontSize: 11, color: '#047857', marginTop: 2 },
});
