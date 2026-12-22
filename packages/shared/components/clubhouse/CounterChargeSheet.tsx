import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { COLORS, RADIUS } from '@/constants/config';
import { clubhouseService, formatRupees, rupeesToPaise, type CounterFlat } from '@/services/clubhouseService';

/** How long the counter waits for the resident to approve on their phone. */
const APPROVAL_WAIT_MS = 2 * 60_000;
const APPROVAL_POLL_MS = 3_000;

type Step =
  | { kind: 'form' }
  | { kind: 'waiting'; challengeId: string; startedAt: number }
  | { kind: 'done'; ok: boolean; title: string; detail?: string };

const messageOf = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message?.replace(/^Unauthorized: /, '') || fallback;

/** Charge a flat's clubhouse tab from the counter. */
export default function CounterChargeSheet({
  visible, onClose, societyId, terminalId, outletName,
}: {
  visible: boolean;
  onClose: () => void;
  societyId: number;
  terminalId: string;
  outletName: string;
}) {
  const [tower, setTower] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [flat, setFlat] = useState<CounterFlat | null>(null);
  const [items, setItems] = useState('');
  const [amount, setAmount] = useState('');
  const [pin, setPin] = useState('');
  const [usePin, setUsePin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'form' });
  const txId = useRef<string | null>(null);

  const reset = () => {
    setTower(''); setFlatNumber(''); setFlat(null); setItems(''); setAmount(''); setPin('');
    setUsePin(false); setError(null); setStep({ kind: 'form' }); txId.current = null;
  };

  useEffect(() => { if (!visible) reset(); }, [visible]);

  // While the resident decides on their phone, check every few seconds.
  useEffect(() => {
    if (step.kind !== 'waiting') return;
    let stopped = false;
    const timer = setInterval(async () => {
      if (stopped) return;
      if (Date.now() - step.startedAt > APPROVAL_WAIT_MS) {
        setStep({ kind: 'done', ok: false, title: 'No answer from the resident', detail: 'The charge was not taken. Try again or ask them to set a PIN.' });
        return;
      }
      try {
        const challenge = await clubhouseService.getChallenge(step.challengeId);
        if (challenge.status === 'APPROVED') setStep({ kind: 'done', ok: true, title: 'Approved and charged', detail: `${formatRupees(challenge.totalPaise)} to ${flat?.unitCode ?? 'the flat'}` });
        if (challenge.status === 'DECLINED') setStep({ kind: 'done', ok: false, title: 'The resident declined', detail: 'Nothing was charged.' });
        if (challenge.status === 'EXPIRED') setStep({ kind: 'done', ok: false, title: 'The request expired', detail: 'Nothing was charged.' });
      } catch {
        // Keep waiting; a dropped request is not an answer.
      }
    }, APPROVAL_POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [step, flat]);

  const findFlat = async () => {
    setBusy(true); setError(null); setFlat(null);
    try {
      setFlat(await clubhouseService.findCounterFlat(societyId, tower, flatNumber));
    } catch (e) {
      setError(messageOf(e, 'Could not find that flat.'));
    } finally {
      setBusy(false);
    }
  };

  const paise = rupeesToPaise(amount);
  const canCharge = !!flat && !!items.trim() && paise !== null && (!usePin || /^\d{4}$/.test(pin)) && !busy;

  const charge = async () => {
    if (!flat || paise === null) return;
    setBusy(true); setError(null);
    txId.current = txId.current ?? Crypto.randomUUID();
    try {
      const res = await clubhouseService.chargeFlat({
        societyId, flat, terminalId, outletName,
        itemsSummary: items.trim(),
        amountPaise: paise,
        authMethod: usePin ? 'PIN' : 'PUSH_CHALLENGE',
        pin: usePin ? pin : undefined,
        clientTxUuid: txId.current,
      });
      if (res.outcome === 'CHALLENGE_PENDING' && res.challenge) {
        setStep({ kind: 'waiting', challengeId: res.challenge.challengeId, startedAt: Date.now() });
      } else if (res.outcome === 'CAPTURED' || res.outcome === 'IDEMPOTENT_REPLAY') {
        setStep({ kind: 'done', ok: true, title: 'Charged', detail: `${formatRupees(res.order?.totalPaise ?? paise)} to ${flat.unitCode}` });
      } else {
        setStep({ kind: 'done', ok: false, title: 'Not charged', detail: res.outcome });
      }
    } catch (e) {
      // A refused PIN or a frozen tab is final for this attempt; let the counter try a new one.
      txId.current = null;
      setError(messageOf(e, 'Could not charge the tab.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.container}>
        <View style={s.header}>
          <Text style={s.title}>Charge a flat&apos;s tab</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={s.icon} onPress={onClose}>
            <Ionicons name="close" size={26} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {step.kind === 'waiting' ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={s.big}>Waiting for {flat?.unitCode} to approve</Text>
            <Text style={s.muted}>The resident gets a request in Mana Community. Nothing is charged until they approve.</Text>
          </View>
        ) : step.kind === 'done' ? (
          <View style={s.center}>
            <Ionicons name={step.ok ? 'checkmark-circle' : 'close-circle'} size={64} color={step.ok ? COLORS.success : COLORS.error} />
            <Text style={s.big}>{step.title}</Text>
            {step.detail && <Text style={s.muted}>{step.detail}</Text>}
            <View style={s.row}>
              <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={reset}>
                <Text style={s.secondaryText}>New charge</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={s.primary} onPress={onClose}>
                <Text style={s.primaryText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Flat</Text>
            <View style={s.row}>
              <TextInput accessibilityLabel="Tower" style={[s.input, s.tower]} value={tower} onChangeText={(t) => { setTower(t); setFlat(null); }} placeholder="Tower" placeholderTextColor={COLORS.textMuted} autoCapitalize="characters" />
              <TextInput accessibilityLabel="Flat number" style={[s.input, s.grow]} value={flatNumber} onChangeText={(t) => { setFlatNumber(t); setFlat(null); }} placeholder="Flat number" placeholderTextColor={COLORS.textMuted} autoCapitalize="characters" onSubmitEditing={() => void findFlat()} />
              <TouchableOpacity accessibilityRole="button" style={[s.secondary, (!flatNumber.trim() || busy) && s.disabled]} disabled={!flatNumber.trim() || busy} onPress={() => void findFlat()}>
                <Text style={s.secondaryText}>Find</Text>
              </TouchableOpacity>
            </View>
            {flat && (
              <View style={s.flatCard}>
                <Ionicons name="home-outline" size={20} color={COLORS.primary} />
                <Text style={s.flatText}>{flat.unitCode}</Text>
              </View>
            )}

            <Text style={s.label}>What was bought</Text>
            <TextInput accessibilityLabel="Items" style={s.input} value={items} onChangeText={setItems} placeholder="For example, 2 coffees, 1 sandwich" placeholderTextColor={COLORS.textMuted} maxLength={200} />

            <Text style={s.label}>Amount, including GST (₹)</Text>
            <TextInput accessibilityLabel="Amount in rupees" style={s.input} value={amount} onChangeText={setAmount} placeholder="0.00" placeholderTextColor={COLORS.textMuted} keyboardType="decimal-pad" />

            <Text style={s.label}>How the resident confirms</Text>
            <View style={s.row}>
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: !usePin }} style={[s.choice, !usePin && s.choiceOn]} onPress={() => setUsePin(false)}>
                <Text style={[s.choiceText, !usePin && s.choiceTextOn]}>On their phone</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: usePin }} style={[s.choice, usePin && s.choiceOn]} onPress={() => setUsePin(true)}>
                <Text style={[s.choiceText, usePin && s.choiceTextOn]}>Tab PIN</Text>
              </TouchableOpacity>
            </View>
            {usePin && (
              <TextInput accessibilityLabel="Resident's tab PIN" style={s.input} value={pin} onChangeText={setPin} placeholder="Resident types their 4-digit PIN" placeholderTextColor={COLORS.textMuted} keyboardType="number-pad" maxLength={4} secureTextEntry />
            )}

            {error && <Text style={s.error}>{error}</Text>}
            <TouchableOpacity accessibilityRole="button" style={[s.primary, s.full, !canCharge && s.disabled]} disabled={!canCharge} onPress={() => void charge()}>
              {busy ? <ActivityIndicator color={COLORS.white} /> : (
                <Text style={s.primaryText}>
                  {paise ? `${usePin ? 'Charge' : 'Send'} ${formatRupees(paise)}${flat ? ` to ${flat.unitCode}` : ''}` : 'Charge'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: COLORS.text },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 20, gap: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  big: { fontSize: 22, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  muted: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', maxWidth: 480 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  tower: { width: 96 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface },
  flatCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primaryLight },
  flatText: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  choice: { flex: 1, minHeight: 48, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  choiceOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  choiceText: { fontWeight: '700', color: COLORS.textSecondary },
  choiceTextOn: { color: COLORS.primary },
  error: { color: COLORS.error, fontSize: 14 },
  primary: { minHeight: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primaryText: { color: COLORS.white, fontWeight: '800', fontSize: 16 },
  full: { marginTop: 12 },
  secondary: { minHeight: 48, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  secondaryText: { color: COLORS.primary, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
