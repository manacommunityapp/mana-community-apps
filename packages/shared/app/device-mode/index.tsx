import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { COLORS, RADIUS } from '@/constants/config';
import { COUNTER_SETUP_ROLES, DISPLAY_SETUP_ROLES, GATE_ROLES, holdsAny } from '@/constants/deviceModes';
import { offlineGateEngine } from '@/services/offlineGateEngine';
import {
  communityDeviceService,
  deviceCode,
  deviceMode,
  type DeviceKind,
  type LocalDeviceMode,
} from '@/services/communityDeviceService';

type Choice = 'GATE' | DeviceKind;

const OPTIONS: { key: Choice; title: string; body: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'GATE', title: 'Gate tablet', body: 'Visitors, deliveries and vehicles at a gate.', icon: 'shield-checkmark-outline' },
  { key: 'CLUBHOUSE_COUNTER', title: 'Clubhouse counter', body: "Check in today's bookings, scan guest passes and charge flats' clubhouse tabs.", icon: 'storefront-outline' },
  { key: 'LOBBY_DISPLAY', title: 'Lobby display', body: 'Shows society notices and upcoming events. Runs signed out.', icon: 'tv-outline' },
];

const PLACEHOLDER: Record<DeviceKind, string> = {
  CLUBHOUSE_COUNTER: 'For example, Clubhouse front desk',
  LOBBY_DISPLAY: 'For example, Tower A lobby',
};

/** Chooses what this tablet is for. Counters and displays then wait for an admin's approval. */
export default function DeviceModeScreen() {
  const router = useRouter();
  const { roles, logout } = useAuth();
  const [current, setCurrent] = useState<LocalDeviceMode | null | undefined>(deviceMode.peek());
  const [code, setCode] = useState('');
  const [choice, setChoice] = useState<DeviceKind | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registeredDisplay, setRegisteredDisplay] = useState(false);

  useEffect(() => {
    void deviceMode.get().then(setCurrent);
    void offlineGateEngine.getOrCreateDeviceId().then((id) => setCode(deviceCode(id)));
  }, []);

  const allowed = (key: Choice) =>
    key === 'GATE' ? holdsAny(roles, GATE_ROLES)
      : key === 'CLUBHOUSE_COUNTER' ? holdsAny(roles, COUNTER_SETUP_ROLES)
        : holdsAny(roles, DISPLAY_SETUP_ROLES);
  const options = OPTIONS.filter((o) => allowed(o.key));

  const pick = (key: Choice) => {
    setError(null);
    if (key === 'GATE') {
      void deviceMode.clear().then(() => router.replace('/guard/tabs/dashboard' as never));
      return;
    }
    setChoice(key);
    setLabel('');
  };

  const register = async () => {
    if (!choice) return;
    setBusy(true);
    setError(null);
    try {
      await communityDeviceService.register(choice, label.trim());
      if (choice === 'CLUBHOUSE_COUNTER') {
        router.replace('/device-mode/counter' as never);
      } else {
        setRegisteredDisplay(true);
      }
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      setError(status === 403
        ? 'This tablet is blocked, or your role cannot set it up. Ask an admin.'
        : 'Could not register this tablet. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const startDisplay = async () => {
    await logout();
    router.replace('/lobby-display' as never);
  };

  if (registeredDisplay) {
    return (
      <SafeAreaView style={s.container}>
        <ScrollView contentContainerStyle={s.body}>
          <Ionicons name="tv-outline" size={40} color={COLORS.primary} />
          <Text style={s.title}>Display registered</Text>
          <Text style={s.text}>
            An admin approves it in Community or Manage: Security, then Clubhouse and lobby tablets. Check the code matches.
          </Text>
          <Text style={s.code}>{code}</Text>
          <Text style={s.text}>
            Sign out now. The display runs without anyone signed in, and shows content as soon as it is approved.
          </Text>
          <TouchableOpacity accessibilityRole="button" style={s.primary} onPress={() => void startDisplay()}>
            <Text style={s.primaryText}>Sign out and start the display</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Set up this tablet</Text>
        <Text style={s.text}>Tablet code <Text style={s.inlineCode}>{code || '…'}</Text></Text>

        {current && (
          <View style={s.currentCard}>
            <Text style={s.cardTitle}>Set up as {current.kind === 'LOBBY_DISPLAY' ? 'a lobby display' : 'the clubhouse counter'}</Text>
            <Text style={s.text}>{current.label}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={s.secondary}
              onPress={() => router.replace((current.kind === 'LOBBY_DISPLAY' ? '/lobby-display' : '/device-mode/counter') as never)}
            >
              <Text style={s.secondaryText}>Open</Text>
            </TouchableOpacity>
          </View>
        )}

        {options.length === 0 && <Text style={s.text}>Your role cannot set up a tablet here. Ask a society admin.</Text>}

        {options.map((o) => (
          <TouchableOpacity
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === o.key }}
            style={[s.option, choice === o.key && s.optionSelected]}
            onPress={() => pick(o.key)}
          >
            <Ionicons name={o.icon} size={28} color={COLORS.primary} />
            <View style={s.grow}>
              <Text style={s.cardTitle}>{o.title}</Text>
              <Text style={s.text}>{o.body}</Text>
            </View>
          </TouchableOpacity>
        ))}

        {choice && (
          <View style={s.form}>
            <Text style={s.label}>Name this tablet</Text>
            <TextInput
              accessibilityLabel="Tablet name"
              style={s.input}
              value={label}
              onChangeText={setLabel}
              placeholder={PLACEHOLDER[choice]}
              placeholderTextColor={COLORS.textMuted}
              maxLength={100}
            />
            {error && <Text style={s.error}>{error}</Text>}
            <TouchableOpacity accessibilityRole="button" style={[s.primary, busy && s.disabled]} disabled={busy} onPress={() => void register()}>
              {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={s.primaryText}>Register and ask for approval</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: 24, gap: 14 },
  grow: { flex: 1 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  text: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  inlineCode: { fontWeight: '800', color: COLORS.text, letterSpacing: 2 },
  code: { fontSize: 40, fontWeight: '800', letterSpacing: 6, color: COLORS.text, textAlign: 'center', marginVertical: 8 },
  currentCard: { backgroundColor: COLORS.primaryLight, borderRadius: RADIUS.lg, padding: 16, gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  optionSelected: { borderColor: COLORS.primary, borderWidth: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  form: { gap: 10, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text, backgroundColor: COLORS.surface },
  error: { color: COLORS.error, fontSize: 13 },
  primary: { minHeight: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
  secondary: { minHeight: 44, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 18 },
  secondaryText: { color: COLORS.primary, fontWeight: '700' },
  disabled: { opacity: 0.6 },
});
