import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { vendorGstService, type GstInvoice } from '@/services/vendorGstService';
import { sharePdf } from '@/utils/sharePdf';
import { COLORS, RADIUS } from '@/constants/config';

const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function thisMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Mana Partner → GST invoices: this month's invoices, the GST to file, and actions on each invoice. */
export default function GstInvoicesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [month, setMonth] = useState(thisMonth());
  const [cancelling, setCancelling] = useState<GstInvoice | null>(null);
  const [reason, setReason] = useState('');
  const [sharing, setSharing] = useState<number | null>(null);

  const profile = useQuery({ queryKey: ['gst', 'profile'], queryFn: vendorGstService.getProfile });
  const list = useQuery({ queryKey: ['gst', 'invoices', month], queryFn: () => vendorGstService.listInvoices(month), enabled: !!profile.data?.saved });
  const summary = useQuery({ queryKey: ['gst', 'summary', month], queryFn: () => vendorGstService.summary(month), enabled: !!profile.data?.saved });

  const refresh = () => qc.invalidateQueries({ queryKey: ['gst'] });
  const fail = (title: string) => (e: any) => Alert.alert(title, e?.response?.data?.message || e?.message || 'Please try again.');
  const paid = useMutation({ mutationFn: (id: number) => vendorGstService.markPaid(id), onSuccess: refresh, onError: fail('Not updated') });
  const cancel = useMutation({
    mutationFn: ({ id, why }: { id: number; why: string }) => vendorGstService.cancel(id, why),
    onSuccess: () => { setCancelling(null); setReason(''); refresh(); },
    onError: fail('Not cancelled'),
  });

  const share = async (inv: GstInvoice) => {
    setSharing(inv.id);
    try {
      const pdf = await vendorGstService.pdf(inv.id);
      await sharePdf(pdf, `${inv.invoiceNumber.replace(/\//g, '-')}.pdf`, `Invoice ${inv.invoiceNumber}`);
    } catch (e: any) {
      Alert.alert('PDF not ready', e?.message || 'Please try again.');
    } finally {
      setSharing(null);
    }
  };

  const monthLabel = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [month]);

  if (profile.isLoading) {
    return <SafeAreaView style={s.container}><ActivityIndicator style={{ marginTop: 60 }} color={COLORS.primary} /></SafeAreaView>;
  }
  if (profile.isError) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <Header title="GST invoices" leftIcon="arrow-back" onLeftPress={() => router.back()} />
        <LoadFailed onRetry={() => profile.refetch()} message="Only registered vendors can issue invoices." />
      </SafeAreaView>
    );
  }

  const sum = summary.data;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header
        title="GST invoices"
        subtitle={profile.data?.gstRegistered ? `GSTIN ${profile.data.gstin}` : 'Bill of supply (no GSTIN)'}
        leftIcon="arrow-back"
        onLeftPress={() => router.back()}
        rightIcon="settings-outline"
        onRightPress={() => router.push('/vendor-finance/gst/profile' as any)}
      />
      {!profile.data?.saved ? (
        <View style={s.content}>
          <View style={s.card}>
            <Ionicons name="receipt-outline" size={28} color={COLORS.primary} />
            <Text style={s.title}>Set up your billing details</Text>
            <Text style={s.hint}>Add your business name, GSTIN (if registered) and state. They print on every invoice.</Text>
            <TouchableOpacity style={s.button} onPress={() => router.push('/vendor-finance/gst/profile' as any)}>
              <Text style={s.buttonText}>Set up</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={list.data ?? []}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={s.content}
          onRefresh={() => refresh()}
          refreshing={list.isRefetching}
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              <View style={s.monthRow}>
                <TouchableOpacity onPress={() => setMonth(shiftMonth(month, -1))} accessibilityLabel="Previous month">
                  <Ionicons name="chevron-back" size={22} color={COLORS.primary} />
                </TouchableOpacity>
                <Text style={s.title}>{monthLabel}</Text>
                <TouchableOpacity disabled={month >= thisMonth()} onPress={() => setMonth(shiftMonth(month, 1))} accessibilityLabel="Next month">
                  <Ionicons name="chevron-forward" size={22} color={month >= thisMonth() ? COLORS.border : COLORS.primary} />
                </TouchableOpacity>
              </View>
              {sum && (
                <View style={s.card}>
                  <Text style={s.label}>{sum.invoices} invoices · {rupees(sum.invoiceValue)}{sum.cancelled ? ` · ${sum.cancelled} cancelled` : ''}</Text>
                  <View style={s.sumRow}><Text style={s.hint}>Taxable to businesses (B2B)</Text><Text style={s.value}>{rupees(sum.b2bTaxable)}</Text></View>
                  <View style={s.sumRow}><Text style={s.hint}>Taxable to consumers (B2C)</Text><Text style={s.value}>{rupees(sum.b2cTaxable)}</Text></View>
                  <View style={s.sumRow}><Text style={s.hint}>CGST + SGST</Text><Text style={s.value}>{rupees(sum.cgst + sum.sgst)}</Text></View>
                  <View style={s.sumRow}><Text style={s.hint}>IGST</Text><Text style={s.value}>{rupees(sum.igst)}</Text></View>
                  {sum.byRate.length > 1 && sum.byRate.map((r) => (
                    <View key={r.gstRate} style={s.sumRow}>
                      <Text style={s.small}>{r.gstRate}% on {rupees(r.taxable)}</Text>
                      <Text style={s.small}>{rupees(r.cgst + r.sgst + r.igst)}</Text>
                    </View>
                  ))}
                </View>
              )}
              <TouchableOpacity style={s.button} onPress={() => router.push('/vendor-finance/gst/new' as any)}>
                <Text style={s.buttonText}>New invoice</Text>
              </TouchableOpacity>
            </View>
          }
          ListEmptyComponent={list.isLoading ? <ActivityIndicator color={COLORS.primary} /> : <Text style={[s.hint, { textAlign: 'center' }]}>No invoices this month.</Text>}
          renderItem={({ item }) => (
            <View style={[s.card, item.status === 'CANCELLED' && { opacity: 0.6 }]}>
              <View style={s.sumRow}>
                <Text style={s.label}>{item.invoiceNumber}</Text>
                <Text style={[s.badge, item.status === 'PAID' ? s.paid : item.status === 'CANCELLED' ? s.cancelled : s.issued]}>{item.status}</Text>
              </View>
              <Text style={s.hint}>{item.buyerName}{item.b2b ? ` · ${item.buyerGstin}` : ''} · {item.invoiceDate}</Text>
              <Text style={s.value}>{rupees(item.grandTotal)}</Text>
              {item.status === 'CANCELLED' && !!item.cancelReason && <Text style={s.small}>Cancelled: {item.cancelReason}</Text>}
              <View style={s.actions}>
                <TouchableOpacity style={s.action} disabled={sharing === item.id} onPress={() => share(item)}>
                  {sharing === item.id ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Text style={s.actionText}>Share PDF</Text>}
                </TouchableOpacity>
                {item.status === 'ISSUED' && (
                  <>
                    <TouchableOpacity style={s.action} onPress={() => paid.mutate(item.id)}><Text style={s.actionText}>Mark paid</Text></TouchableOpacity>
                    <TouchableOpacity style={s.action} onPress={() => setCancelling(item)}><Text style={[s.actionText, { color: COLORS.error }]}>Cancel</Text></TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={!!cancelling} transparent animationType="fade" onRequestClose={() => setCancelling(null)}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.title}>Cancel {cancelling?.invoiceNumber}?</Text>
            <Text style={s.hint}>The number stays used, as GST requires. The invoice is left out of this month's totals.</Text>
            <TextInput style={s.input} value={reason} onChangeText={setReason} placeholder="Reason" placeholderTextColor={COLORS.textSecondary} />
            <View style={s.actions}>
              <TouchableOpacity style={s.action} onPress={() => setCancelling(null)}><Text style={s.actionText}>Keep</Text></TouchableOpacity>
              <TouchableOpacity
                style={s.action}
                disabled={!reason.trim() || cancel.isPending}
                onPress={() => cancelling && cancel.mutate({ id: cancelling.id, why: reason.trim() })}
              >
                <Text style={[s.actionText, { color: COLORS.error }]}>Cancel invoice</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  card: { gap: 6, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  value: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  hint: { fontSize: 13, color: COLORS.textSecondary },
  small: { fontSize: 12, color: COLORS.textSecondary },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 13, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  issued: { backgroundColor: '#FEF3C7', color: '#92400E' },
  paid: { backgroundColor: '#D1FAE5', color: '#065F46' },
  cancelled: { backgroundColor: '#FEE2E2', color: '#991B1B' },
  actions: { flexDirection: 'row', gap: 16, marginTop: 6 },
  action: { paddingVertical: 4 },
  actionText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 10, color: COLORS.text },
});
