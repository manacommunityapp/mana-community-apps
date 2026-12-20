import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { meterService, type MeterView } from '@/services/meterService';

const QUICK = [200, 500, 1000];

function reason(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || 'Could not top up. Please try again.';
}

const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** The prepaid meter on the resident's flat: what is left, and a top-up from the advance wallet. */
export default function MeterScreen() {
  const client = useQueryClient();
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const { data = [], isLoading, isRefetching, refetch } = useQuery({ queryKey: ['my-meters'], queryFn: () => meterService.mine() });

  const topUp = useMutation({
    mutationFn: ({ meter, amount }: { meter: MeterView; amount: number }) => meterService.recharge(meter.meterId, amount),
    onSuccess: (meter) => {
      setError('');
      setNotice(`Meter topped up. Balance is now ${rupees(meter.balance)}.`);
      setAmounts((a) => ({ ...a, [meter.meterId]: '' }));
      void client.invalidateQueries({ queryKey: ['my-meters'] });
    },
    onError: (err) => { setNotice(''); setError(reason(err)); },
  });

  return (
    <ScrollView style={s.safe} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}>
      {notice ? <Text style={s.notice}>{notice}</Text> : null}
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
      {isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}
      {!isLoading && data.length === 0 ? (
        <Text style={s.muted}>There is no prepaid meter on your flat. Ask the society office if you expected one.</Text>
      ) : null}

      {data.map((meter) => {
        const entered = amounts[meter.meterId] ?? '';
        const amount = Number(entered);
        const tooMuch = amount > meter.walletBalance;
        return (
          <View key={meter.meterId} style={s.card}>
            <Text style={s.title}>Meter for {meter.unitNumber}</Text>
            <Text style={[s.balance, meter.lowBalance && s.low]}>{rupees(meter.balance)}</Text>
            <Text style={s.line}>Left on the meter · {rupees(meter.ratePerUnit)} a unit · {meter.totalConsumed} units used so far</Text>
            {meter.disconnected ? <Text style={s.error}>Supply is cut off. A top-up reconnects it.</Text> : null}
            {meter.lowBalance && !meter.disconnected ? <Text style={s.warn}>Balance is low. Top up before it runs out.</Text> : null}

            <Text style={s.label}>Top up from your advance wallet ({rupees(meter.walletBalance)} available)</Text>
            <View style={s.chips}>
              {QUICK.map((q) => (
                <TouchableOpacity key={q} style={s.chip} onPress={() => setAmounts({ ...amounts, [meter.meterId]: String(q) })}>
                  <Text style={s.chipText}>{rupees(q)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={s.input} value={entered} keyboardType="numeric" placeholder="Amount ₹"
              onChangeText={(v) => setAmounts({ ...amounts, [meter.meterId]: v })} />
            {tooMuch ? <Text style={s.warn}>Your wallet has only {rupees(meter.walletBalance)}. Add money to the wallet first.</Text> : null}
            <TouchableOpacity style={[s.button, (!(amount > 0) || tooMuch || topUp.isPending) && s.off]}
              disabled={!(amount > 0) || tooMuch || topUp.isPending}
              onPress={() => { setNotice(''); setError(''); topUp.mutate({ meter, amount }); }}>
              {topUp.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Top up</Text>}
            </TouchableOpacity>
          </View>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: SPACING.md, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.md, padding: 16, gap: 8, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  balance: { fontSize: 32, fontWeight: '800', color: COLORS.text },
  low: { color: '#B91C1C' },
  line: { fontSize: 13, color: COLORS.textMuted },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 8 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: '#EEF2FF' },
  chipText: { color: COLORS.primary, fontWeight: '700' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, fontSize: 15, color: COLORS.text },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, padding: 14, alignItems: 'center' },
  off: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  muted: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', padding: 24 },
  notice: { color: '#065F46', backgroundColor: '#D1FAE5', padding: 10, borderRadius: RADIUS.md },
  error: { color: '#B91C1C', backgroundColor: '#FEE2E2', padding: 10, borderRadius: RADIUS.md },
  warn: { color: '#92400E', fontSize: 13 },
});
