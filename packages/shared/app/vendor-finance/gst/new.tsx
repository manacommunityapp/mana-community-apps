import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { vendorGstService, previewTotals, GST_RATES } from '@/services/vendorGstService';
import { sharePdf } from '@/utils/sharePdf';
import { COLORS, RADIUS } from '@/constants/config';

interface DraftLine { description: string; hsnSac: string; quantity: string; unit: string; rate: string; gstRate: number }

const blank = (gst: number): DraftLine => ({ description: '', hsnSac: '', quantity: '1', unit: '', rate: '', gstRate: gst });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** New GST invoice: customer, items with HSN/SAC and GST rate, live totals; the server numbers and saves it. */
export default function NewGstInvoiceScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['gst', 'profile'], queryFn: vendorGstService.getProfile });
  const registered = !!profile.data?.gstRegistered;
  const [buyer, setBuyer] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([blank(0)]);

  const setLine = (i: number, patch: Partial<DraftLine>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const numeric = (t: string) => t.replace(/[^0-9.]/g, '');

  // Same state unless the business buyer's GSTIN says otherwise; the server decides on save.
  const sameState = !buyerGstin.trim() || buyerGstin.trim().slice(0, 2) === profile.data?.stateCode;
  const totals = useMemo(
    () => previewTotals(lines.map((l) => ({ quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0, gstRate: registered ? l.gstRate : 0 })), sameState),
    [lines, sameState, registered],
  );

  const create = useMutation({
    mutationFn: () => vendorGstService.createInvoice({
      buyerName: buyer.trim(),
      buyerGstin: buyerGstin.trim() || undefined,
      buyerPhone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
      lines: lines.map((l) => ({
        description: l.description.trim(),
        hsnSac: l.hsnSac.trim() || null,
        quantity: Number(l.quantity),
        unit: l.unit.trim() || null,
        rate: Number(l.rate),
        gstRate: registered ? l.gstRate : 0,
      })),
    }),
    onSuccess: (inv) => {
      qc.invalidateQueries({ queryKey: ['gst'] });
      Alert.alert(`Invoice ${inv.invoiceNumber}`, `Saved for ${rupees(inv.grandTotal)}.`, [
        { text: 'Done', onPress: () => router.back() },
        {
          text: 'Share PDF',
          onPress: async () => {
            try {
              await sharePdf(await vendorGstService.pdf(inv.id), `${inv.invoiceNumber.replace(/\//g, '-')}.pdf`, `Invoice ${inv.invoiceNumber}`);
            } catch (e: any) {
              Alert.alert('PDF not ready', e?.message || 'Please try again.');
            }
            router.back();
          },
        },
      ]);
    },
    onError: (e: any) => Alert.alert('Invoice not saved', e?.response?.data?.message || e?.message || 'Please try again.'),
  });

  const ready = buyer.trim() && lines.every((l) => l.description.trim() && Number(l.quantity) > 0 && l.rate !== '' && Number(l.rate) >= 0);

  if (profile.isLoading) return <SafeAreaView style={s.container}><ActivityIndicator style={{ marginTop: 60 }} color={COLORS.primary} /></SafeAreaView>;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title={registered ? 'New tax invoice' : 'New bill of supply'} leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Customer</Text>
        <TextInput style={s.input} value={buyer} onChangeText={setBuyer} placeholder="Name" placeholderTextColor={COLORS.textSecondary} />
        <TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone (optional)" placeholderTextColor={COLORS.textSecondary} />
        <TextInput
          style={s.input}
          value={buyerGstin}
          onChangeText={(t) => setBuyerGstin(t.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
          autoCapitalize="characters"
          placeholder="Customer GSTIN (for business customers)"
          placeholderTextColor={COLORS.textSecondary}
        />

        <Text style={s.label}>Items</Text>
        {lines.map((l, i) => (
          <View key={i} style={s.card}>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} value={l.description} onChangeText={(t) => setLine(i, { description: t })} placeholder="Item or service" placeholderTextColor={COLORS.textSecondary} />
              {lines.length > 1 && (
                <TouchableOpacity onPress={() => setLines((ls) => ls.filter((_, k) => k !== i))} accessibilityLabel="Remove item">
                  <Ionicons name="trash-outline" size={20} color={COLORS.error} />
                </TouchableOpacity>
              )}
            </View>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} value={l.quantity} onChangeText={(t) => setLine(i, { quantity: numeric(t) })} keyboardType="decimal-pad" placeholder="Qty" placeholderTextColor={COLORS.textSecondary} />
              <TextInput style={[s.input, { flex: 1 }]} value={l.unit} onChangeText={(t) => setLine(i, { unit: t.slice(0, 10) })} placeholder="Unit" placeholderTextColor={COLORS.textSecondary} />
              <TextInput style={[s.input, { flex: 1.4 }]} value={l.rate} onChangeText={(t) => setLine(i, { rate: numeric(t) })} keyboardType="decimal-pad" placeholder="Price ₹" placeholderTextColor={COLORS.textSecondary} />
            </View>
            <TextInput style={s.input} value={l.hsnSac} onChangeText={(t) => setLine(i, { hsnSac: t.replace(/[^0-9]/g, '').slice(0, 8) })} keyboardType="number-pad" placeholder="HSN/SAC code (4, 6 or 8 digits)" placeholderTextColor={COLORS.textSecondary} />
            {registered && (
              <View style={[s.row, { flexWrap: 'wrap' }]}>
                {GST_RATES.map((r) => (
                  <TouchableOpacity key={r} style={[s.chip, l.gstRate === r && s.chipOn]} onPress={() => setLine(i, { gstRate: r })}>
                    <Text style={[s.chipText, l.gstRate === r && s.chipTextOn]}>{r}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
        <TouchableOpacity onPress={() => setLines((ls) => [...ls, blank(ls[ls.length - 1]?.gstRate ?? 0)])}>
          <Text style={s.link}>+ Add item</Text>
        </TouchableOpacity>

        <TextInput style={s.input} value={notes} onChangeText={setNotes} placeholder="Notes (optional)" placeholderTextColor={COLORS.textSecondary} />

        <View style={s.card}>
          <View style={s.sumRow}><Text style={s.hint}>Taxable value</Text><Text style={s.value}>{rupees(totals.taxable)}</Text></View>
          {registered && sameState && (
            <>
              <View style={s.sumRow}><Text style={s.hint}>CGST</Text><Text style={s.value}>{rupees(totals.cgst)}</Text></View>
              <View style={s.sumRow}><Text style={s.hint}>SGST</Text><Text style={s.value}>{rupees(totals.sgst)}</Text></View>
            </>
          )}
          {registered && !sameState && <View style={s.sumRow}><Text style={s.hint}>IGST</Text><Text style={s.value}>{rupees(totals.igst)}</Text></View>}
          {totals.roundOff !== 0 && <View style={s.sumRow}><Text style={s.hint}>Round off</Text><Text style={s.value}>{rupees(totals.roundOff)}</Text></View>}
          <View style={s.sumRow}><Text style={s.label}>Total</Text><Text style={s.total}>{rupees(totals.total)}</Text></View>
        </View>

        <TouchableOpacity style={[s.button, (!ready || create.isPending) && { opacity: 0.5 }]} disabled={!ready || create.isPending} onPress={() => create.mutate()}>
          {create.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save invoice</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 8 },
  card: { gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 8 },
  value: { fontSize: 14, color: COLORS.text },
  total: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  hint: { fontSize: 13, color: COLORS.textSecondary },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 10, color: COLORS.text, backgroundColor: COLORS.surface },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontSize: 13 },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  link: { color: COLORS.primary, fontWeight: '600', paddingVertical: 4 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
