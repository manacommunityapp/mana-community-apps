import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import {
  quoteTotals, supplierError, supplierProcurementService, type QuoteInput, type QuoteLineState,
} from '@/services/supplierProcurementService';

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function SupplierRfqScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rfqId = Number(id);
  const router = useRouter();
  const queryClient = useQueryClient();
  const rfq = useQuery({ queryKey: ['supplier-rfq', rfqId], queryFn: () => supplierProcurementService.rfq(rfqId), enabled: Number.isFinite(rfqId) });

  const [lines, setLines] = useState<Record<number, QuoteLineState>>({});
  const [delivery, setDelivery] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(plusDays(5));
  const [validUntil, setValidUntil] = useState(plusDays(15));
  const [terms, setTerms] = useState('');
  const [notes, setNotes] = useState('');

  const items = rfq.data?.items ?? [];
  const totals = useMemo(() => quoteTotals(items, lines, delivery), [items, lines, delivery]);
  const setLine = (itemId: number, patch: Partial<QuoteLineState>) =>
    setLines((prev) => ({ ...prev, [itemId]: { ...(prev[itemId] ?? { price: '', gst: '18', leadDays: '3' }), ...patch } }));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['supplier-rfq', rfqId] });
    queryClient.invalidateQueries({ queryKey: ['supplier-rfqs'] });
    queryClient.invalidateQueries({ queryKey: ['supplier-quotes'] });
  };

  const submit = useMutation({
    mutationFn: (input: QuoteInput) => supplierProcurementService.submitQuote(rfqId, input),
    onSuccess: () => {
      refresh();
      Alert.alert('Quote sent', 'The society will see your quote. You will see here if it is chosen.');
    },
    onError: (e) => Alert.alert('Quote not sent', supplierError(e, 'Please check the prices and try again.')),
  });

  const withdraw = useMutation({
    mutationFn: (quoteId: number) => supplierProcurementService.withdrawQuote(quoteId),
    onSuccess: refresh,
    onError: (e) => Alert.alert('Could not withdraw', supplierError(e, 'Please try again.')),
  });

  const send = () => {
    const priced = items.filter((i) => lines[i.id]?.price?.trim());
    if (priced.length === 0) return Alert.alert('Add prices', 'Enter a price for at least one item.');
    for (const i of priced) {
      const p = Number(lines[i.id].price);
      if (!Number.isFinite(p) || p < 0) return Alert.alert('Check prices', `Enter a valid price for ${i.productName}.`);
    }
    if (!DATE_RE.test(deliveryDate) || !DATE_RE.test(validUntil)) {
      return Alert.alert('Check dates', 'Enter dates as YYYY-MM-DD.');
    }
    submit.mutate({
      items: priced.map((i) => ({
        rfqItemId: i.id,
        pricePerUnit: Number(lines[i.id].price),
        gstPercent: Number(lines[i.id].gst || 18),
        leadTimeDays: Number(lines[i.id].leadDays || 3),
      })),
      deliveryCharge: totals.deliveryCharge,
      deliveryDate,
      validUntil,
      paymentTerms: terms.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  if (rfq.isLoading) {
    return <View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }
  if (rfq.isError || !rfq.data) {
    return (
      <View style={s.center}>
        <Stack.Screen options={{ headerShown: true, title: 'Request for quote' }} />
        <Text style={s.emptyTitle}>This request isn't available</Text>
        <Text style={s.meta}>{supplierError(rfq.error, 'It may have closed or not be open to you.')}</Text>
        <TouchableOpacity style={s.secondaryBtn} onPress={() => router.back()}><Text style={s.secondaryBtnText}>Back</Text></TouchableOpacity>
      </View>
    );
  }

  const r = rfq.data;
  const mine = r.myQuote;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: r.rfqNumber, headerBackTitle: 'Back' }} />
      <ScrollView style={s.container} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          <Text style={s.title}>{r.title}</Text>
          {r.description ? <Text style={s.meta}>{r.description}</Text> : null}
          <Text style={s.meta}>Deliver to {r.deliveryLocation || '—'} by {r.deliveryDeadline || '—'}</Text>
          <Text style={s.meta}>Quotes close {r.quotationDeadline || '—'}</Text>
        </View>

        {mine ? (
          <View style={s.card}>
            <Text style={s.section}>Your quote</Text>
            <Text style={s.total}>{inr(Number(mine.grandTotal))} incl. GST</Text>
            <Text style={s.meta}>Status: {mine.status === 'SUBMITTED' ? 'Sent' : mine.status}</Text>
            <Text style={s.meta}>Delivery {mine.deliveryDate} · Valid till {mine.validUntil}</Text>
            {(mine.status === 'SUBMITTED' || mine.status === 'SHORTLISTED') && (
              <TouchableOpacity
                style={s.secondaryBtn}
                disabled={withdraw.isPending}
                onPress={() => Alert.alert('Withdraw this quote?', 'You can send a new one while the request is open.', [
                  { text: 'Keep', style: 'cancel' },
                  { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate(mine.id) },
                ])}
              >
                <Text style={s.secondaryBtnText}>Withdraw quote</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
            <Text style={s.section}>Your prices</Text>
            {items.map((item) => (
              <View key={item.id} style={s.card}>
                <Text style={s.itemName}>{item.productName}</Text>
                <Text style={s.meta}>{item.quantity} {item.unit}{item.specifications ? ` · ${item.specifications}` : ''}</Text>
                <View style={s.row}>
                  <View style={s.field}>
                    <Text style={s.label}>Price per {item.unit} (₹)</Text>
                    <TextInput style={s.input} keyboardType="decimal-pad" placeholder="0" value={lines[item.id]?.price ?? ''}
                      onChangeText={(v) => setLine(item.id, { price: v })} />
                  </View>
                  <View style={s.fieldSmall}>
                    <Text style={s.label}>GST %</Text>
                    <TextInput style={s.input} keyboardType="number-pad" value={lines[item.id]?.gst ?? '18'}
                      onChangeText={(v) => setLine(item.id, { gst: v })} />
                  </View>
                  <View style={s.fieldSmall}>
                    <Text style={s.label}>Days</Text>
                    <TextInput style={s.input} keyboardType="number-pad" value={lines[item.id]?.leadDays ?? '3'}
                      onChangeText={(v) => setLine(item.id, { leadDays: v })} />
                  </View>
                </View>
              </View>
            ))}

            <View style={s.card}>
              <Text style={s.label}>Delivery charge (₹)</Text>
              <TextInput style={s.input} keyboardType="decimal-pad" placeholder="0" value={delivery} onChangeText={setDelivery} />
              <Text style={s.label}>Delivery date (YYYY-MM-DD)</Text>
              <TextInput style={s.input} value={deliveryDate} onChangeText={setDeliveryDate} autoCapitalize="none" />
              <Text style={s.label}>Quote valid until (YYYY-MM-DD)</Text>
              <TextInput style={s.input} value={validUntil} onChangeText={setValidUntil} autoCapitalize="none" />
              <Text style={s.label}>Payment terms</Text>
              <TextInput style={s.input} placeholder="e.g. 30 days after delivery" value={terms} onChangeText={setTerms} />
              <Text style={s.label}>Notes</Text>
              <TextInput style={[s.input, { minHeight: 60 }]} multiline value={notes} onChangeText={setNotes} />
            </View>

            <View style={s.card}>
              <Text style={s.meta}>Items {inr(totals.subTotal)} · GST {inr(totals.gst)} · Delivery {inr(totals.deliveryCharge)}</Text>
              <Text style={s.total}>Total {inr(totals.grandTotal)}</Text>
              <TouchableOpacity style={[s.primaryBtn, submit.isPending && { opacity: 0.6 }]} disabled={submit.isPending} onPress={send}>
                <Text style={s.primaryBtnText}>{submit.isPending ? 'Sending…' : 'Send quote'}</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 8, backgroundColor: COLORS.background },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.sm, gap: 4, ...SHADOWS.sm },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  section: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginVertical: SPACING.sm },
  itemName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.textSecondary },
  row: { flexDirection: 'row', gap: 8, marginTop: 6 },
  field: { flex: 2 },
  fieldSmall: { flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginTop: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, color: COLORS.text, backgroundColor: '#fff' },
  total: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  primaryBtn: { marginTop: SPACING.sm, backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { marginTop: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingVertical: 10, alignItems: 'center', paddingHorizontal: 20 },
  secondaryBtnText: { color: COLORS.text, fontWeight: '600' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
});
