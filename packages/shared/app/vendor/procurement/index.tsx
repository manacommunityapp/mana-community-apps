import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl, TextInput } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import {
  supplierError,
  supplierProcurementService,
  type SupplierAuction,
  type SupplierCatalogProduct,
  type SupplierFeedbackEvent,
  type SupplierPurchaseOrder,
  type SupplierQuote,
  type SupplierRfq,
} from '@/services/supplierProcurementService';

type Tab = 'requests' | 'auctions' | 'quotes' | 'orders' | 'products' | 'feedback';

const inr = (n?: number) => `₹${Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');

const QUOTE_STATUS: Record<string, { label: string; color: string }> = {
  SUBMITTED: { label: 'Sent', color: '#2563EB' },
  SHORTLISTED: { label: 'Shortlisted', color: '#7C3AED' },
  AWARDED: { label: 'Won', color: '#059669' },
  REJECTED: { label: 'Not chosen', color: '#6B7280' },
  WITHDRAWN: { label: 'Withdrawn', color: '#9CA3AF' },
};

const PO_STATUS: Record<string, { label: string; color: string }> = {
  SENT: { label: 'Waiting for you', color: '#D97706' },
  ACKNOWLEDGED: { label: 'Confirmed', color: '#2563EB' },
  PARTIAL: { label: 'Part delivered', color: '#7C3AED' },
  FULFILLED: { label: 'Delivered', color: '#059669' },
  CANCELLED: { label: 'Cancelled', color: '#6B7280' },
};

export default function SupplierProcurementScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('requests');
  const [refreshing, setRefreshing] = useState(false);

  const account = useQuery({ queryKey: ['supplier-me'], queryFn: supplierProcurementService.me });
  const isSupplier = (account.data?.length ?? 0) > 0;
  const rfqs = useQuery({ queryKey: ['supplier-rfqs'], queryFn: supplierProcurementService.openRfqs, enabled: isSupplier });
  const quotes = useQuery({ queryKey: ['supplier-quotes'], queryFn: supplierProcurementService.myQuotes, enabled: isSupplier });
  const orders = useQuery({ queryKey: ['supplier-pos'], queryFn: supplierProcurementService.purchaseOrders, enabled: isSupplier });
  const auctions = useQuery({ queryKey: ['supplier-auctions'], queryFn: supplierProcurementService.auctions, enabled: isSupplier });
  const products = useQuery({ queryKey: ['supplier-catalog-products'], queryFn: supplierProcurementService.products, enabled: isSupplier });
  const feedback = useQuery({ queryKey: ['supplier-feedback'], queryFn: supplierProcurementService.performance, enabled: isSupplier });
  const [bidInput, setBidInput] = useState<Record<number, string>>({});
  const [replyInput, setReplyInput] = useState<Record<number, string>>({});
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodUnit, setProdUnit] = useState('units');
  const [prodMoq, setProdMoq] = useState('10');

  const bid = useMutation({
    mutationFn: ({ rfqId, amount }: { rfqId: number; amount: number }) => supplierProcurementService.bid(rfqId, amount),
    onSuccess: (_r, { rfqId }) => {
      setBidInput((prev) => ({ ...prev, [rfqId]: '' }));
      queryClient.invalidateQueries({ queryKey: ['supplier-auctions'] });
    },
    onError: (e) => Alert.alert('Bid not placed', supplierError(e, 'Please try again.')),
  });
  const withdrawBid = useMutation({
    mutationFn: (rfqId: number) => supplierProcurementService.withdrawBid(rfqId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplier-auctions'] }),
    onError: (e) => Alert.alert('Could not withdraw', supplierError(e, 'Please try again.')),
  });

  const confirm = useMutation({
    mutationFn: (poId: number) => supplierProcurementService.acknowledge(poId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplier-pos'] }),
    onError: (e) => Alert.alert('Could not confirm', supplierError(e, 'Please try again.')),
  });

  const addProduct = useMutation({
    mutationFn: () => supplierProcurementService.createProduct({
      name: prodName.trim(),
      category: 'OTHER',
      unit: prodUnit.trim() || 'units',
      wholesalePrice: Number(prodPrice),
      moq: Number(prodMoq) || 1,
    }),
    onSuccess: () => {
      setProdName('');
      setProdPrice('');
      queryClient.invalidateQueries({ queryKey: ['supplier-catalog-products'] });
    },
    onError: (e) => Alert.alert('Could not add product', supplierError(e, 'Please try again.')),
  });

  const replyFeedback = useMutation({
    mutationFn: ({ id, response }: { id: number; response: string }) =>
      supplierProcurementService.respondPerformance(id, response),
    onSuccess: (_r, { id }) => {
      setReplyInput(prev => ({ ...prev, [id]: '' }));
      queryClient.invalidateQueries({ queryKey: ['supplier-feedback'] });
    },
    onError: (e) => Alert.alert('Could not post reply', supplierError(e, 'Please try again.')),
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([account.refetch(), rfqs.refetch(), auctions.refetch(), quotes.refetch(), orders.refetch(), products.refetch(), feedback.refetch()]);
    setRefreshing(false);
  }, [account, rfqs, auctions, quotes, orders, products, feedback]);

  const waiting = (orders.data ?? []).filter((po) => po.status === 'SENT').length;

  const renderRfq = (rfq: SupplierRfq) => (
    <TouchableOpacity key={rfq.id} style={s.card} onPress={() => router.push(`/vendor/procurement/rfq/${rfq.id}` as never)}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle} numberOfLines={1}>{rfq.title}</Text>
        {rfq.myQuote ? (
          <Text style={[s.pill, { color: QUOTE_STATUS[rfq.myQuote.status]?.color ?? COLORS.primary }]}>
            {QUOTE_STATUS[rfq.myQuote.status]?.label ?? rfq.myQuote.status}
          </Text>
        ) : (
          <Text style={[s.pill, { color: '#D97706' }]}>Quote needed</Text>
        )}
      </View>
      <Text style={s.meta}>{rfq.rfqNumber} · {rfq.items.length} item{rfq.items.length === 1 ? '' : 's'}</Text>
      <Text style={s.meta}>Quote by {day(rfq.quotationDeadline)} · Deliver by {day(rfq.deliveryDeadline)}</Text>
    </TouchableOpacity>
  );

  const placeBid = (a: SupplierAuction) => {
    const amount = Number(bidInput[a.rfq.id]);
    if (!Number.isFinite(amount) || amount <= 0) return Alert.alert('Enter a bid', 'Enter your total price for the whole request.');
    if (a.lowestBid != null && amount >= a.lowestBid && a.myRank !== 1) {
      return Alert.alert('Bid is not lowest', `The lowest bid is ${inr(a.lowestBid)}. Place it anyway?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Place bid', onPress: () => bid.mutate({ rfqId: a.rfq.id, amount }) },
      ]);
    }
    bid.mutate({ rfqId: a.rfq.id, amount });
  };

  const renderAuction = (a: SupplierAuction) => (
    <View key={a.rfq.id} style={s.card}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle} numberOfLines={1}>{a.rfq.title}</Text>
        {a.won ? <Text style={[s.pill, { color: '#059669' }]}>Won</Text>
          : a.myRank ? <Text style={[s.pill, { color: a.myRank === 1 ? '#059669' : '#D97706' }]}>You are #{a.myRank}</Text>
          : <Text style={[s.pill, { color: COLORS.textSecondary }]}>No bid yet</Text>}
      </View>
      <Text style={s.meta}>{a.rfq.rfqNumber} · {a.rfq.items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', ')}</Text>
      <Text style={s.meta}>
        Closes {a.auctionDeadline ? new Date(a.auctionDeadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
        {' · '}{a.bidCount} bid{a.bidCount === 1 ? '' : 's'}{a.lowestBid != null ? ` · Lowest ${inr(a.lowestBid)}` : ''}
      </Text>
      {a.myBid != null ? <Text style={s.total}>Your bid {inr(a.myBid)}</Text> : null}
      <View style={s.bidRow}>
        <TextInput
          style={s.bidInput}
          keyboardType="decimal-pad"
          placeholder="Total price (₹)"
          value={bidInput[a.rfq.id] ?? ''}
          onChangeText={(v) => setBidInput((prev) => ({ ...prev, [a.rfq.id]: v }))}
        />
        <TouchableOpacity style={[s.bidBtn, bid.isPending && { opacity: 0.6 }]} disabled={bid.isPending} onPress={() => placeBid(a)}>
          <Text style={s.primaryBtnText}>{a.myBid != null ? 'Lower bid' : 'Bid'}</Text>
        </TouchableOpacity>
      </View>
      {a.myBid != null && (
        <TouchableOpacity onPress={() => withdrawBid.mutate(a.rfq.id)} disabled={withdrawBid.isPending}>
          <Text style={s.link}>Withdraw my bid</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderQuote = (q: SupplierQuote) => (
    <TouchableOpacity key={q.id} style={s.card} onPress={() => router.push(`/vendor/procurement/rfq/${q.rfqId}` as never)}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle} numberOfLines={1}>{q.rfqTitle}</Text>
        <Text style={[s.pill, { color: QUOTE_STATUS[q.status]?.color ?? COLORS.primary }]}>{QUOTE_STATUS[q.status]?.label ?? q.status}</Text>
      </View>
      <Text style={s.meta}>{q.rfqNumber} · {inr(q.grandTotal)} incl. GST</Text>
      <Text style={s.meta}>Delivery {day(q.deliveryDate)} · Valid till {day(q.validUntil)}</Text>
    </TouchableOpacity>
  );

  const renderOrder = (po: SupplierPurchaseOrder) => (
    <View key={po.id} style={s.card}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle}>{po.poNumber}</Text>
        <Text style={[s.pill, { color: PO_STATUS[po.status]?.color ?? COLORS.primary }]}>{PO_STATUS[po.status]?.label ?? po.status}</Text>
      </View>
      {po.items.map((line, i) => (
        <Text key={i} style={s.meta}>{line.quantity} {line.unit} {line.productName} · {inr(line.totalPrice)}</Text>
      ))}
      <Text style={s.total}>{inr(po.grandTotal)} incl. GST</Text>
      <Text style={s.meta}>Deliver to {po.deliveryAddress || '—'} by {day(po.deliveryDeadline)}</Text>
      {po.paymentTerms ? <Text style={s.meta}>Payment: {po.paymentTerms}</Text> : null}
      {po.status === 'SENT' && (
        <TouchableOpacity
          style={[s.primaryBtn, confirm.isPending && { opacity: 0.6 }]}
          disabled={confirm.isPending}
          onPress={() => Alert.alert('Confirm this order?', `You agree to deliver ${po.poNumber} as listed.`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Confirm', onPress: () => confirm.mutate(po.id) },
          ])}
        >
          <Text style={s.primaryBtnText}>Confirm order</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderProduct = (p: SupplierCatalogProduct) => (
    <View key={p.id} style={s.card}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle}>{p.name}</Text>
        <Text style={[s.pill, { color: p.inStock ? '#059669' : '#DC2626' }]}>{p.inStock ? 'In stock' : 'Out of stock'}</Text>
      </View>
      <Text style={s.meta}>{inr(p.wholesalePrice)} / {p.unit} · MOQ {p.moq} · GST {p.gstPercent}%</Text>
    </View>
  );

  const renderFeedback = (f: SupplierFeedbackEvent) => (
    <View key={f.id} style={s.card}>
      <View style={s.rowBetween}>
        <Text style={s.cardTitle}>{f.eventType.replace(/_/g, ' ')}</Text>
        <Text style={s.meta}>{day(f.createdAt)}</Text>
      </View>
      {f.notes ? <Text style={s.meta}>{f.notes}</Text> : null}
      {f.supplierResponse ? (
        <Text style={[s.meta, { color: COLORS.primary, fontWeight: '600' }]}>Your reply: {f.supplierResponse}</Text>
      ) : (
        <View style={s.bidRow}>
          <TextInput
            style={s.bidInput}
            placeholder="Add factual response..."
            value={replyInput[f.id] ?? ''}
            onChangeText={(v) => setReplyInput(prev => ({ ...prev, [f.id]: v }))}
          />
          <TouchableOpacity
            style={s.bidBtn}
            disabled={replyFeedback.isPending || !(replyInput[f.id] ?? '').trim()}
            onPress={() => replyFeedback.mutate({ id: f.id, response: (replyInput[f.id] ?? '').trim() })}
          >
            <Text style={s.primaryBtnText}>Reply</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const list = tab === 'requests' ? rfqs : tab === 'auctions' ? auctions : tab === 'quotes' ? quotes : tab === 'orders' ? orders : tab === 'products' ? products : feedback;
  const items = (list.data ?? []) as unknown[];
  const empty = {
    requests: 'No requests for quotes are open to you right now.',
    auctions: 'No live auctions are open to you right now.',
    quotes: "You haven't sent any quotes yet.",
    orders: 'No purchase orders yet. They appear here when a society accepts your quote.',
    products: 'No wholesale catalogue items yet. Add one above.',
    feedback: 'No delivery or quality feedback recorded yet.',
  }[tab];

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Society procurement', headerBackTitle: 'Back' }} />
      <ScrollView
        style={s.container}
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />}
      >
        {account.isLoading ? (
          <View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
        ) : account.isError ? (
          <View style={s.center}>
            <Text style={s.emptyTitle}>Couldn't load your supplier account</Text>
            <Text style={s.emptySub}>{supplierError(account.error, 'Pull down to try again.')}</Text>
          </View>
        ) : !isSupplier ? (
          <View style={s.center}>
            <Ionicons name="business-outline" size={40} color={COLORS.textSecondary} />
            <Text style={s.emptyTitle}>You're not a society supplier yet</Text>
            <Text style={s.emptySub}>
              Ask the society's committee to add your business as a supplier with this account's mobile number.
              Their requests for quotes then appear here.
            </Text>
          </View>
        ) : (
          <>
            <Text style={s.supplierName}>{account.data!.map((a) => a.businessName).join(' · ')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
              <View style={s.tabs}>
                {([
                  ['requests', `RFQs (${rfqs.data?.length ?? 0})`],
                  ['auctions', 'Auctions'],
                  ['quotes', 'Quotes'],
                  ['orders', waiting ? `Orders (${waiting})` : 'Orders'],
                  ['products', 'Catalogue'],
                  ['feedback', 'Feedback'],
                ] as [Tab, string][]).map(([key, label]) => (
                  <TouchableOpacity key={key} style={[s.tab, { paddingHorizontal: 14 }, tab === key && s.tabActive]} onPress={() => setTab(key)}>
                    <Text style={[s.tabText, tab === key && s.tabTextActive]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            {tab === 'products' && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Add Wholesale Product</Text>
                <View style={s.bidRow}>
                  <TextInput style={s.bidInput} placeholder="Product name" value={prodName} onChangeText={setProdName} />
                  <TextInput style={[s.bidInput, { maxWidth: 90 }]} placeholder="Price ₹" keyboardType="decimal-pad" value={prodPrice} onChangeText={setProdPrice} />
                </View>
                <View style={s.bidRow}>
                  <TextInput style={s.bidInput} placeholder="Unit (e.g. kg)" value={prodUnit} onChangeText={setProdUnit} />
                  <TextInput style={[s.bidInput, { maxWidth: 80 }]} placeholder="MOQ" keyboardType="number-pad" value={prodMoq} onChangeText={setProdMoq} />
                  <TouchableOpacity style={s.bidBtn} disabled={addProduct.isPending || !prodName.trim() || !prodPrice} onPress={() => addProduct.mutate()}>
                    <Text style={s.primaryBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {list.isLoading ? (
              <View style={s.center}><ActivityIndicator color={COLORS.primary} /></View>
            ) : list.isError ? (
              <Text style={s.emptySub}>{supplierError(list.error, "Couldn't load this list. Pull down to try again.")}</Text>
            ) : items.length === 0 ? (
              <Text style={s.emptySub}>{empty}</Text>
            ) : tab === 'requests' ? (
              (rfqs.data ?? []).map(renderRfq)
            ) : tab === 'auctions' ? (
              (auctions.data ?? []).map(renderAuction)
            ) : tab === 'quotes' ? (
              (quotes.data ?? []).map(renderQuote)
            ) : tab === 'orders' ? (
              (orders.data ?? []).map(renderOrder)
            ) : tab === 'products' ? (
              (products.data ?? []).map(renderProduct)
            ) : (
              (feedback.data ?? []).map(renderFeedback)
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 48 },
  center: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  supplierName: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: SPACING.sm },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md },
  tab: { flex: 1, paddingVertical: 10, borderRadius: RADIUS.md, backgroundColor: '#F3F4F6', alignItems: 'center' },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.sm, gap: 4, ...SHADOWS.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },
  pill: { fontSize: 12, fontWeight: '700' },
  meta: { fontSize: 13, color: COLORS.textSecondary },
  total: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  primaryBtn: { marginTop: SPACING.sm, backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  bidRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  bidInput: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, color: COLORS.text },
  bidBtn: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingHorizontal: 18, justifyContent: 'center' },
  link: { color: COLORS.primary, fontWeight: '600', marginTop: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  emptySub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
});
