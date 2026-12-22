import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Header } from '@/components/common/Header';
import { eventSponsorService } from '@/services/eventSponsorService';
import { COLORS, RADIUS } from '@/constants/config';

/**
 * At a community event, scan the QR code at a sponsor's stall. The visitor decides whether the sponsor
 * gets their phone number; without it the sponsor only sees their name.
 */
export default function ScanStallScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const [saving, setSaving] = useState(false);

  const onScan = ({ data }: { data: string }) => {
    if (scanned || !data) return;
    if (!data.toLowerCase().startsWith('mana-stall:')) {
      setScanned('');
      Alert.alert('Not a stall code', 'This QR code is not from a sponsor stall at your society’s event.', [
        { text: 'Scan again', onPress: () => setScanned(null) },
      ]);
      return;
    }
    setScanned(data);
  };

  const confirm = async () => {
    if (!scanned) return;
    setSaving(true);
    try {
      const res = await eventSponsorService.visitStall(scanned, share);
      Alert.alert(
        'Visit recorded',
        res.sharedContact
          ? `${res.sponsorName} can now contact you on your phone number.`
          : `${res.sponsorName} sees only your name.`,
        [{ text: 'Done', onPress: () => router.back() }],
      );
    } catch (err: any) {
      Alert.alert('Not recorded', err?.response?.data?.message || err?.message || 'Please try again.', [
        { text: 'OK', onPress: () => setScanned(null) },
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Visit a stall" subtitle="Scan the sponsor's QR code" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <View style={s.content}>
        {!permission?.granted ? (
          <TouchableOpacity style={s.cameraOff} onPress={requestPermission}>
            <Ionicons name="camera-outline" size={32} color={COLORS.textSecondary} />
            <Text style={s.text}>Allow camera access to scan</Text>
          </TouchableOpacity>
        ) : scanned ? (
          <View style={s.card}>
            <Ionicons name="storefront-outline" size={28} color={COLORS.primary} />
            <Text style={s.title}>Record your visit to this stall?</Text>
            <View style={s.row}>
              <Text style={[s.text, { flex: 1 }]}>Share my phone number with this sponsor</Text>
              <Switch value={share} onValueChange={setShare} />
            </View>
            <Text style={s.hint}>
              {share ? 'The sponsor may call or message you.' : 'The sponsor will see only your name.'}
            </Text>
            <TouchableOpacity style={[s.button, saving && s.buttonOff]} disabled={saving} onPress={confirm}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Record visit</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setScanned(null)}>
              <Text style={s.link}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <CameraView
            style={s.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanned === null ? onScan : undefined}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, padding: 16 },
  camera: { flex: 1, borderRadius: RADIUS.lg, overflow: 'hidden' },
  cameraOff: { height: 220, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  card: { gap: 14, padding: 16, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 17, fontWeight: '600', color: COLORS.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { color: COLORS.text, fontSize: 14 },
  hint: { color: COLORS.textSecondary, fontSize: 13 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center' },
  buttonOff: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: COLORS.primary, textAlign: 'center', fontSize: 14 },
});
