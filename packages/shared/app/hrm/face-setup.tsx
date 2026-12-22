import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { hrmService } from '@/services/hrmService';
import { biometricAccessService } from '@/services/biometricAccessService';
import { privacyService } from '@/services/privacyService';
import { useAuth } from '@/hooks/useAuth';
import { COLORS, RADIUS } from '@/constants/config';

/**
 * Register the member's own face so attendance selfies are matched against it. The server extracts the
 * face template; the phone keeps no copy. Needs the separate biometric consent (DPDP Act s.6).
 */
export default function FaceSetupScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

  const status = useQuery({ queryKey: ['hrm', 'face-check'], queryFn: hrmService.getFaceCheckStatus });

  const register = async () => {
    if (!user?.id || !user?.communityId) {
      Alert.alert('Face check', 'Your account is not linked to a society yet.');
      return;
    }
    if (!camera.current) {
      Alert.alert('Camera required', 'Allow camera access to take the photo.');
      return;
    }
    setSaving(true);
    try {
      await privacyService.grantConsent('BIOMETRIC');
      const photo = await camera.current.takePictureAsync({ quality: 0.6, base64: true });
      if (!photo?.base64) throw new Error('The photo could not be taken. Please try again.');
      const u = user as any;
      await biometricAccessService.enrollMyFace({
        userId: Number(user.id),
        communityId: Number(user.communityId),
        personName: u.fullName || u.name || 'Staff member',
        faceImageBase64: photo.base64,
      });
      await queryClient.invalidateQueries({ queryKey: ['hrm', 'face-check'] });
      Alert.alert('Face registered', 'Your check-in selfies will now be matched to this photo.', [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message;
      Alert.alert('Face not registered', msg || 'Please try again in good light, facing the camera.');
    } finally {
      setSaving(false);
    }
  };

  const data = status.data;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Face check" subtitle="Register your face for attendance" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <ScrollView contentContainerStyle={s.content}>
        {status.isLoading ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : data && !data.faceCheckOn ? (
          <View style={s.note}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.textSecondary} />
            <Text style={s.noteText}>
              Your society has not switched on face matching yet. Your selfie is still saved with each check-in.
            </Text>
          </View>
        ) : data?.faceRegistered ? (
          <View style={[s.note, s.noteOk]}>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
            <Text style={s.noteText}>Your face is registered. You can take a new photo below to replace it.</Text>
          </View>
        ) : null}

        {data?.faceCheckOn !== false && (
          <>
            {permission?.granted ? (
              <CameraView ref={camera} style={s.camera} facing="front" />
            ) : (
              <TouchableOpacity style={s.cameraOff} onPress={requestPermission}>
                <Ionicons name="camera-outline" size={32} color={COLORS.textSecondary} />
                <Text style={s.noteText}>Allow camera access</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={s.consent} onPress={() => setAgreed(a => !a)} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }}>
              <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={22} color={COLORS.primary} />
              <Text style={s.consentText}>
                I agree that my society may keep a face template, made from this photo, to confirm it is me when I check in. I can withdraw this in Privacy Centre.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.button, (!agreed || saving || !permission?.granted) && s.buttonOff]}
              disabled={!agreed || saving || !permission?.granted}
              onPress={register}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Take photo and register</Text>}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 16 },
  note: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  noteOk: { borderColor: COLORS.success },
  noteText: { flex: 1, color: COLORS.text, fontSize: 14 },
  camera: { height: 340, borderRadius: RADIUS.lg, overflow: 'hidden' },
  cameraOff: { height: 200, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  consent: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  consentText: { flex: 1, color: COLORS.textSecondary, fontSize: 13, lineHeight: 18 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center' },
  buttonOff: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
