import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { offlinePaymentService, type OfflineMode } from '@/services/offlinePaymentService';

const MODES: { id: OfflineMode; label: string; needsRef: boolean }[] = [
  { id: 'CASH', label: 'Cash', needsRef: false },
  { id: 'CHEQUE', label: 'Cheque', needsRef: true },
  { id: 'EFT', label: 'Bank transfer', needsRef: true },
  { id: 'UPI', label: 'UPI', needsRef: true },
];

function reason(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || 'Could not send this. Please try again.';
}

/** The resident says they paid a bill another way; the society office verifies it. */
export default function OfflinePaymentScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { invoiceId, due, bill } = useLocalSearchParams<{ invoiceId?: string; due?: string; bill?: string }>();
  const [mode, setMode] = useState<OfflineMode>('CHEQUE');
  const [amount, setAmount] = useState(due && Number(due) > 0 ? String(due) : '');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const needsRef = MODES.find((m) => m.id === mode)?.needsRef ?? false;
  const valid = Number(invoiceId) > 0 && Number(amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(paidOn) && (!needsRef || reference.trim().length > 0);

  const send = useMutation({
    mutationFn: () => offlinePaymentService.submit({
      invoiceId: Number(invoiceId), mode, amount: Number(amount),
      referenceNo: reference.trim() || undefined, paidOn, note: note.trim() || undefined,
    }),
    onSuccess: () => {
      void client.invalidateQueries();
    },
    onError: (err) => setError(reason(err)),
  });

  if (send.isSuccess) {
    return (
      <View style={s.done}>
        <Text style={s.doneTitle}>Sent to the office</Text>
        <Text style={s.line}>They will check your {MODES.find((m) => m.id === mode)?.label.toLowerCase()} payment and mark the bill paid. You will get a notice when they do.</Text>
        <TouchableOpacity style={s.button} onPress={() => router.back()}>
          <Text style={s.buttonText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={s.safe} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>I paid this bill another way</Text>
      {bill ? <Text style={s.line}>Bill {bill}</Text> : null}
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}

      <Text style={s.label}>How did you pay?</Text>
      <View style={s.chips}>
        {MODES.map((m) => (
          <TouchableOpacity key={m.id} style={[s.chip, mode === m.id && s.chipOn]} onPress={() => setMode(m.id)}>
            <Text style={[s.chipText, mode === m.id && s.chipTextOn]}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={s.label}>Amount paid (₹)</Text>
      <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="numeric" />
      {needsRef ? (
        <>
          <Text style={s.label}>{mode === 'CHEQUE' ? 'Cheque number' : 'Reference or UTR number'}</Text>
          <TextInput style={s.input} value={reference} onChangeText={setReference} autoCapitalize="characters" />
        </>
      ) : null}
      <Text style={s.label}>Paid on (YYYY-MM-DD)</Text>
      <TextInput style={s.input} value={paidOn} onChangeText={setPaidOn} />
      <Text style={s.label}>Note (optional)</Text>
      <TextInput style={s.input} value={note} onChangeText={setNote} />

      <TouchableOpacity style={[s.button, (!valid || send.isPending) && s.off]} disabled={!valid || send.isPending}
        onPress={() => { setError(''); send.mutate(); }}>
        {send.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Send to the office</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: SPACING.md, gap: 8 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  line: { fontSize: 13, color: COLORS.textMuted },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 8 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, fontSize: 15, color: COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 14, alignItems: 'center', marginTop: 16 },
  off: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  error: { color: '#B91C1C', backgroundColor: '#FEE2E2', padding: 10, borderRadius: RADIUS.md },
  done: { flex: 1, padding: SPACING.lg, justifyContent: 'center', gap: 12, backgroundColor: COLORS.background },
  doneTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text },
});
