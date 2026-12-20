import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import QrCodeDisplay from '@/components/common/QrCodeDisplay';
import { gateOpsService } from '@/services/gateOpsService';

/** The resident's identity code for the gate. It is signed by the server and renewed before it expires. */
export default function ResidentIdQr({ size = 140 }: { size?: number }) {
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const issued = await gateOpsService.myResidentCode();
      setCode(issued.code);
      setFailed(false);
      const wait = new Date(issued.expiresAt).getTime() - Date.now() - 15000;
      timer.current = setTimeout(load, Math.max(wait, 10000));
    } catch {
      setFailed(true);
      timer.current = setTimeout(load, 30000);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  if (code) return <QrCodeDisplay value={code} size={size} color="#1E1B4B" backgroundColor="#FFFFFF" />;
  if (failed) return <View style={[s.box, { width: size, height: size }]}><Text style={s.text}>Code unavailable. Check your connection.</Text></View>;
  return <View style={[s.box, { width: size, height: size }]}><ActivityIndicator /></View>;
}

const s = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 11, color: '#64748B', textAlign: 'center' },
});
