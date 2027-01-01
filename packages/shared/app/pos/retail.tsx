import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useAppTheme } from '@/context/ThemeContext';
import { RADIUS } from '@/constants/config';
import {
  availableStockOf,
  buildWhatsAppReceiptUrl,
  computeRetailBill,
  findProductByBarcode,
  formatRetailReceiptText,
  isLowStock,
  retailPosService,
  type RetailOrderDto,
} from '@/services/retailPosService';

type Tab = 'register' | 'products' | 'purchase' | 'orders';
type TenderMethod = 'CASH' | 'UPI' | 'CARD' | 'KHATA';

const TENDERS: TenderMethod[] = ['CASH', 'UPI', 'CARD', 'KHATA'];
const inr = (n: number) => `₹${Number(n || 0).toFixed(2)}`;

export default function MobileRetailPosScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { palette } = useAppTheme();

  const [tab, setTab] = useState<Tab>('register');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<number, number>>({});
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<TenderMethod>('CASH');
  const [discountPct, setDiscountPct] = useState('0');
  const [gstPct, setGstPct] = useState('5');
  const [tenderedCash, setTenderedCash] = useState('');

  // Product form
  const [prodName, setProdName] = useState('');
  const [prodBarcode, setProdBarcode] = useState('');
  const [prodUnit, setProdUnit] = useState('pcs');
  const [prodPrice, setProdPrice] = useState('');

  // Purchase form
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [poQtys, setPoQtys] = useState<Record<number, number>>({});

  const productsQ = useQuery({ queryKey: ['retail-pos-products'], queryFn: retailPosService.getProducts });
  const customersQ = useQuery({ queryKey: ['retail-pos-customers'], queryFn: retailPosService.getCustomers });
  const suppliersQ = useQuery({ queryKey: ['retail-pos-suppliers'], queryFn: retailPosService.getSuppliers });
  const ordersQ = useQuery({ queryKey: ['retail-pos-orders'], queryFn: () => retailPosService.getOrders() });

  const products = productsQ.data ?? [];
  const customers = customersQ.data ?? [];
  const suppliers = suppliersQ.data ?? [];
  const orders = ordersQ.data ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q),
    );
  }, [products, search]);

  const cartLines = useMemo(() => products.filter((p) => (cart[p.id] ?? 0) > 0), [products, cart]);

  const bill = useMemo(
    () =>
      computeRetailBill({
        lines: cartLines.map((p) => ({ qty: cart[p.id] ?? 0, unitPrice: p.unitPrice })),
        discountPercent: Number(discountPct) || 0,
        taxRatePercent: Number(gstPct) || 0,
        tenderedAmount: paymentMethod === 'CASH' && tenderedCash.trim() ? Number(tenderedCash) : null,
      }),
    [cartLines, cart, discountPct, gstPct, paymentMethod, tenderedCash],
  );

  const saleMut = useMutation({
    mutationFn: async (status: 'FULFILLED' | 'PENDING') => {
      if (status === 'FULFILLED' && paymentMethod === 'KHATA' && !customerId) {
        throw new Error('Select a customer before billing to Khata credit.');
      }
      return retailPosService.createOrder({
        type: 'SALES',
        partyId: customerId,
        orderDate: new Date().toISOString().slice(0, 10),
        status,
        paymentMethod,
        paymentStatus: status === 'FULFILLED' && paymentMethod !== 'KHATA' ? 'PAID' : 'PENDING',
        discountPercent: Number(discountPct) || 0,
        taxRatePercent: Number(gstPct) || 0,
        tenderedAmount: tenderedCash.trim() ? Number(tenderedCash) : undefined,
        items: cartLines.map((p) => ({ productId: p.id, productName: p.name, qty: cart[p.id], unitPrice: p.unitPrice })),
      });
    },
    onSuccess: (created) => {
      setCart({});
      setTenderedCash('');
      qc.invalidateQueries({ queryKey: ['retail-pos-products'] });
      qc.invalidateQueries({ queryKey: ['retail-pos-orders'] });
      const text = formatRetailReceiptText(created);
      const custPhone = customers.find((c) => c.id === created.partyId)?.phone;
      Alert.alert(`Bill ${created.code}`, `${created.status} · ${inr(created.total)}`, [
        { text: 'Share Receipt', onPress: () => void Share.share({ message: text }) },
        { text: 'WhatsApp', onPress: () => void Linking.openURL(buildWhatsAppReceiptUrl(custPhone, text)) },
        { text: 'OK' },
      ]);
    },
    onError: (err: Error) => Alert.alert('Checkout failed', err.message || 'Unable to complete sale.'),
  });

  const addProductMut = useMutation({
    mutationFn: () =>
      retailPosService.createProduct({
        name: prodName.trim(),
        barcode: prodBarcode.trim() || undefined,
        unit: prodUnit.trim() || 'pcs',
        unitPrice: Number(prodPrice),
        reorderLevel: 10,
      }),
    onSuccess: () => {
      setProdName('');
      setProdBarcode('');
      setProdPrice('');
      qc.invalidateQueries({ queryKey: ['retail-pos-products'] });
      Alert.alert('Saved', 'Product added to retail catalog.');
    },
    onError: (err: Error) => Alert.alert('Error', err.message || 'Could not add product.'),
  });

  const poMut = useMutation({
    mutationFn: async () => {
      if (!supplierId) throw new Error('Select a supplier.');
      const lines = products.filter((p) => (poQtys[p.id] ?? 0) > 0);
      if (!lines.length) throw new Error('Enter at least one quantity.');
      return retailPosService.createOrder({
        type: 'PURCHASE',
        partyId: supplierId,
        orderDate: new Date().toISOString().slice(0, 10),
        status: 'OPEN',
        items: lines.map((p) => ({ productId: p.id, productName: p.name, qty: poQtys[p.id], unitPrice: p.unitPrice })),
      });
    },
    onSuccess: (created) => {
      setPoQtys({});
      qc.invalidateQueries({ queryKey: ['retail-pos-orders'] });
      Alert.alert(`PO ${created.code}`, 'Purchase order opened. Mark received in Orders when goods arrive.');
    },
    onError: (err: Error) => Alert.alert('PO failed', err.message || 'Could not create purchase order.'),
  });

  const fulfillMut = useMutation({
    mutationFn: (ord: RetailOrderDto) =>
      retailPosService.updateOrder(ord.id, {
        type: ord.type,
        partyId: ord.partyId,
        orderDate: ord.orderDate,
        status: 'FULFILLED',
        paymentMethod: ord.paymentMethod || 'CASH',
        paymentStatus: 'PAID',
        items: ord.items,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['retail-pos-products'] });
      qc.invalidateQueries({ queryKey: ['retail-pos-orders'] });
    },
    onError: (err: Error) => Alert.alert('Update failed', err.message || 'Could not update order.'),
  });

  function handleBarcodeAdd() {
    if (!search.trim()) return;
    const hit = findProductByBarcode(products, search.trim());
    if (hit) {
      setCart((c) => ({ ...c, [hit.id]: (c[hit.id] ?? 0) + 1 }));
      setSearch('');
    } else {
      Alert.alert('Not found', `No product matched barcode "${search.trim()}".`);
    }
  }

  return (
    <SafeAreaView style={[s.container, { backgroundColor: palette.appBg }]} edges={['top']}>
      <Header title="Retail Counter POS" leftIcon="arrow-back" onLeftPress={() => router.back()} />

      <View style={s.tabBar}>
        {(['register', 'products', 'purchase', 'orders'] as Tab[]).map((k) => (
          <TouchableOpacity
            key={k}
            style={[s.tabBtn, { backgroundColor: tab === k ? palette.primary : palette.surface }]}
            onPress={() => setTab(k)}
          >
            <Text style={[s.tabTxt, { color: tab === k ? '#FFF' : palette.text }]}>
              {k === 'register' ? 'Till' : k === 'products' ? 'Items' : k === 'purchase' ? 'PO' : 'Orders'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {productsQ.isLoading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={palette.primary} />
      ) : (
        <ScrollView
          contentContainerStyle={s.body}
          refreshControl={<RefreshControl refreshing={productsQ.isFetching} onRefresh={() => void productsQ.refetch()} />}
        >
          {tab === 'register' ? (
            <>
              <View style={s.rowGap}>
                <TextInput
                  style={[s.input, { flex: 1, backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
                  placeholder="Scan barcode or search product..."
                  placeholderTextColor={palette.textMuted}
                  value={search}
                  onChangeText={setSearch}
                  onSubmitEditing={handleBarcodeAdd}
                />
                <TouchableOpacity style={[s.smallBtn, { backgroundColor: palette.primary }]} onPress={handleBarcodeAdd}>
                  <Text style={s.whiteBtnTxt}>+ Scan</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
                <TouchableOpacity
                  style={[s.chip, { backgroundColor: customerId == null ? palette.primary : palette.surface, borderColor: palette.border }]}
                  onPress={() => setCustomerId(null)}
                >
                  <Text style={{ color: customerId == null ? '#FFF' : palette.text, fontSize: 12 }}>Walk-in</Text>
                </TouchableOpacity>
                {customers.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[s.chip, { backgroundColor: customerId === c.id ? palette.primary : palette.surface, borderColor: palette.border }]}
                    onPress={() => setCustomerId(c.id)}
                  >
                    <Text style={{ color: customerId === c.id ? '#FFF' : palette.text, fontSize: 12 }}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {filtered.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[s.card, { backgroundColor: palette.surface, borderColor: isLowStock(p) ? '#F59E0B' : palette.border }]}
                  onPress={() => setCart((c) => ({ ...c, [p.id]: (c[p.id] ?? 0) + 1 }))}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.title, { color: palette.text }]}>{p.name}</Text>
                    <Text style={[s.sub, { color: palette.textMuted }]}>
                      Stock: {availableStockOf(p)} {p.unit || 'pcs'}{p.barcode ? ` · ${p.barcode}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.price, { color: palette.primary }]}>{inr(p.unitPrice)}</Text>
                    {cart[p.id] ? <Text style={[s.sub, { color: palette.text }]}>In bill: {cart[p.id]}</Text> : null}
                  </View>
                </TouchableOpacity>
              ))}

              <View style={[s.summaryBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[s.sectionHeader, { color: palette.text }]}>Bill & Tender</Text>
                <View style={s.chipsRow}>
                  {TENDERS.map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[s.chip, { backgroundColor: paymentMethod === m ? palette.primary : palette.appBg, borderColor: palette.border }]}
                      onPress={() => setPaymentMethod(m)}
                    >
                      <Text style={{ color: paymentMethod === m ? '#FFF' : palette.text, fontSize: 12, fontWeight: '600' }}>{m}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={s.rowGap}>
                  <TextInput
                    style={[s.input, { flex: 1, color: palette.text, borderColor: palette.border }]}
                    keyboardType="decimal-pad"
                    placeholder="Disc %"
                    value={discountPct}
                    onChangeText={setDiscountPct}
                  />
                  <TextInput
                    style={[s.input, { flex: 1, color: palette.text, borderColor: palette.border }]}
                    keyboardType="decimal-pad"
                    placeholder="GST %"
                    value={gstPct}
                    onChangeText={setGstPct}
                  />
                  {paymentMethod === 'CASH' ? (
                    <TextInput
                      style={[s.input, { flex: 1, color: palette.text, borderColor: palette.border }]}
                      keyboardType="decimal-pad"
                      placeholder="Cash"
                      value={tenderedCash}
                      onChangeText={setTenderedCash}
                    />
                  ) : null}
                </View>

                <Text style={[s.totalLine, { color: palette.text }]}>
                  Net Payable: {inr(bill.netPayable)}{bill.changeAmount > 0 ? ` · Change ${inr(bill.changeAmount)}` : ''}
                </Text>

                <View style={s.rowGap}>
                  <TouchableOpacity
                    style={[s.primaryBtn, { flex: 1, backgroundColor: palette.primary, opacity: cartLines.length ? 1 : 0.5 }]}
                    disabled={!cartLines.length || saleMut.isPending}
                    onPress={() => saleMut.mutate('FULFILLED')}
                  >
                    <Text style={s.whiteBtnTxt}>Complete Sale</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.outlineBtn, { flex: 1, borderColor: palette.border, opacity: cartLines.length ? 1 : 0.5 }]}
                    disabled={!cartLines.length || saleMut.isPending}
                    onPress={() => saleMut.mutate('PENDING')}
                  >
                    <Text style={{ color: palette.text, fontWeight: '600' }}>Hold</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          ) : null}

          {tab === 'products' ? (
            <View style={[s.summaryBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.sectionHeader, { color: palette.text }]}>Add Retail Item</Text>
              <TextInput style={[s.input, { color: palette.text, borderColor: palette.border }]} placeholder="Item name *" value={prodName} onChangeText={setProdName} />
              <TextInput style={[s.input, { color: palette.text, borderColor: palette.border }]} placeholder="Barcode (optional)" value={prodBarcode} onChangeText={setProdBarcode} />
              <View style={s.rowGap}>
                <TextInput style={[s.input, { flex: 1, color: palette.text, borderColor: palette.border }]} placeholder="Unit (pcs/kg)" value={prodUnit} onChangeText={setProdUnit} />
                <TextInput style={[s.input, { flex: 1, color: palette.text, borderColor: palette.border }]} placeholder="Price ₹ *" keyboardType="decimal-pad" value={prodPrice} onChangeText={setProdPrice} />
              </View>
              <TouchableOpacity
                style={[s.primaryBtn, { backgroundColor: palette.primary }]}
                disabled={!prodName.trim() || !prodPrice || addProductMut.isPending}
                onPress={() => addProductMut.mutate()}
              >
                <Text style={s.whiteBtnTxt}>Save Product</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {tab === 'purchase' ? (
            <View style={[s.summaryBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.sectionHeader, { color: palette.text }]}>Supplier Purchase Order</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
                {suppliers.map((sup) => (
                  <TouchableOpacity
                    key={sup.id}
                    style={[s.chip, { backgroundColor: supplierId === sup.id ? palette.primary : palette.appBg, borderColor: palette.border }]}
                    onPress={() => setSupplierId(sup.id)}
                  >
                    <Text style={{ color: supplierId === sup.id ? '#FFF' : palette.text, fontSize: 12 }}>{sup.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {products.map((p) => (
                <View key={p.id} style={s.rowBetween}>
                  <Text style={{ color: palette.text, flex: 1 }}>{p.name}</Text>
                  <TouchableOpacity onPress={() => setPoQtys((q) => ({ ...q, [p.id]: (q[p.id] ?? 0) + 5 }))}>
                    <Text style={{ color: palette.primary, fontWeight: '700' }}>+5 ({poQtys[p.id] ?? 0})</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={[s.primaryBtn, { backgroundColor: palette.primary }]} onPress={() => poMut.mutate()}>
                <Text style={s.whiteBtnTxt}>Create Purchase Order</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {tab === 'orders' ? (
            <>
              {orders.map((ord) => (
                <View key={ord.id} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.title, { color: palette.text }]}>{ord.code} · {ord.type} · {ord.partyName}</Text>
                    <Text style={[s.sub, { color: palette.textMuted }]}>
                      {ord.status} · {ord.paymentMethod || 'CASH'} · {inr(ord.total)}
                    </Text>
                  </View>
                  {ord.status !== 'FULFILLED' ? (
                    <TouchableOpacity
                      style={[s.smallBtn, { backgroundColor: palette.primary }]}
                      onPress={() => fulfillMut.mutate(ord)}
                    >
                      <Text style={s.whiteBtnTxt}>{ord.type === 'PURCHASE' ? 'Receive' : 'Complete'}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  tabBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.md, alignItems: 'center' },
  tabTxt: { fontSize: 13, fontWeight: '700' },
  body: { padding: 14, gap: 10, paddingBottom: 40 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  chipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: RADIUS.md, padding: 12 },
  summaryBox: { borderWidth: 1, borderRadius: RADIUS.md, padding: 14, gap: 10, marginTop: 6 },
  sectionHeader: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12, marginTop: 2 },
  price: { fontSize: 14, fontWeight: '700' },
  totalLine: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  primaryBtn: { paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center' },
  outlineBtn: { paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center', borderWidth: 1 },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: RADIUS.md, alignItems: 'center' },
  whiteBtnTxt: { color: '#FFF', fontWeight: '700', fontSize: 13 },
});
