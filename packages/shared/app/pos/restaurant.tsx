import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  formatKotText,
  previewRestaurantOrder,
  restaurantPosService,
} from '@/services/restaurantPosService';

type Tab = 'pad' | 'kds' | 'orders' | 'menu';
const TABLES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
const inr = (n: number) => `₹${Number(n || 0).toFixed(2)}`;

export default function MobileRestaurantPosScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { palette } = useAppTheme();

  const [tab, setTab] = useState<Tab>('pad');
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState('T1');
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState<Record<number, number>>({});

  // Setup & menu drafts
  const [restName, setRestName] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('');

  const restaurantQ = useQuery({
    queryKey: ['pos-my-restaurant'],
    queryFn: restaurantPosService.getMyRestaurant,
    retry: false,
  });
  const restaurant = restaurantQ.data;
  const restaurantId = restaurant?.id;

  const menuQ = useQuery({
    queryKey: ['pos-rest-menu', restaurantId],
    queryFn: () => restaurantPosService.getMenu(restaurantId!),
    enabled: !!restaurantId,
  });
  const kdsQ = useQuery({
    queryKey: ['pos-rest-kds', restaurantId],
    queryFn: () => restaurantPosService.getKdsOrders(restaurantId!),
    enabled: !!restaurantId,
  });
  const ordersQ = useQuery({
    queryKey: ['pos-rest-orders', restaurantId],
    queryFn: () => restaurantPosService.getProviderOrders(restaurantId!),
    enabled: !!restaurantId,
  });

  const menuItems = menuQ.data ?? [];
  const kdsOrders = kdsQ.data ?? [];
  const orders = ordersQ.data ?? [];

  const selected = useMemo(() => menuItems.filter((m) => (cart[m.id] ?? 0) > 0), [menuItems, cart]);
  const preview = useMemo(
    () =>
      previewRestaurantOrder({
        lines: selected.map((m) => ({ qty: cart[m.id] ?? 0, unitPrice: m.price })),
        gstPercent: 5,
      }),
    [selected, cart],
  );

  const createRestMut = useMutation({
    mutationFn: () => restaurantPosService.createRestaurant({ name: restName.trim(), cuisineType: 'INDIAN' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pos-my-restaurant'] }),
    onError: (e: Error) => Alert.alert('Setup failed', e.message || 'Could not create restaurant.'),
  });

  const placeOrderMut = useMutation({
    mutationFn: () =>
      restaurantPosService.createOrder({
        restaurantId: restaurantId!,
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        paymentMethod: 'PENDING',
        paidNow: false,
        gstPercent: 5,
        notes: notes.trim() || undefined,
        items: selected.map((m) => ({ itemId: m.id, quantity: cart[m.id] })),
      }),
    onSuccess: (created) => {
      setCart({});
      setNotes('');
      qc.invalidateQueries({ queryKey: ['pos-rest-kds', restaurantId] });
      qc.invalidateQueries({ queryKey: ['pos-rest-orders', restaurantId] });
      const kot = formatKotText(created, restaurant?.name);
      Alert.alert(`KOT ${created.orderNumber || `#${created.id}`}`, `Total ${inr(created.totalAmount)}`, [
        { text: 'Share KOT', onPress: () => void Share.share({ message: kot }) },
        { text: 'OK' },
      ]);
      setTab('kds');
    },
    onError: (e: Error) => Alert.alert('Order failed', e.message || 'Could not send KOT.'),
  });

  const kdsActionMut = useMutation({
    mutationFn: async (p: { id: number; action: 'accept' | 'ready' | 'reject' }) => {
      if (p.action === 'accept') return restaurantPosService.acceptKdsOrder(p.id, 20);
      if (p.action === 'ready') return restaurantPosService.markKdsReady(p.id);
      return restaurantPosService.rejectKdsOrder(p.id, 'KITCHEN_REJECTED');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-rest-kds', restaurantId] });
      qc.invalidateQueries({ queryKey: ['pos-rest-orders', restaurantId] });
    },
    onError: (e: Error) => Alert.alert('KDS error', e.message || 'Action failed.'),
  });

  const settleMut = useMutation({
    mutationFn: (p: { id: number; method: 'CASH' | 'UPI' }) => restaurantPosService.settleOrder(p.id, p.method),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pos-rest-orders', restaurantId] }),
    onError: (e: Error) => Alert.alert('Settlement failed', e.message || 'Could not settle payment.'),
  });

  const addDishMut = useMutation({
    mutationFn: () =>
      restaurantPosService.createMenuItem(restaurantId!, {
        name: dishName.trim(),
        price: Number(dishPrice),
        isVeg: true,
        isAvailable: true,
      }),
    onSuccess: () => {
      setDishName('');
      setDishPrice('');
      qc.invalidateQueries({ queryKey: ['pos-rest-menu', restaurantId] });
    },
    onError: (e: Error) => Alert.alert('Error', e.message || 'Could not add dish.'),
  });

  if (restaurantQ.isLoading) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: palette.appBg }]} edges={['top']}>
        <Header title="Restaurant & KDS POS" leftIcon="arrow-back" onLeftPress={() => router.back()} />
        <ActivityIndicator style={{ marginTop: 48 }} color={palette.primary} />
      </SafeAreaView>
    );
  }

  if (!restaurant) {
    const errStatus = (restaurantQ.error as { response?: { status?: number } } | null)?.response?.status;
    return (
      <SafeAreaView style={[s.container, { backgroundColor: palette.appBg }]} edges={['top']}>
        <Header title="Restaurant Setup" leftIcon="arrow-back" onLeftPress={() => router.back()} />
        <ScrollView contentContainerStyle={s.body}>
          {errStatus && errStatus !== 404 ? (
            <View style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.title, { color: palette.text }]}>Could not load restaurant outlet</Text>
              <TouchableOpacity style={[s.btn, { backgroundColor: palette.primary }]} onPress={() => void restaurantQ.refetch()}>
                <Text style={s.whiteTxt}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.title, { color: palette.text }]}>Create Restaurant Outlet</Text>
              <TextInput
                style={[s.input, { color: palette.text, borderColor: palette.border }]}
                placeholder="Outlet name *"
                value={restName}
                onChangeText={setRestName}
              />
              <TouchableOpacity
                style={[s.btn, { backgroundColor: palette.primary }]}
                disabled={!restName.trim() || createRestMut.isPending}
                onPress={() => createRestMut.mutate()}
              >
                <Text style={s.whiteTxt}>Save Outlet</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[s.container, { backgroundColor: palette.appBg }]} edges={['top']}>
      <Header title={restaurant.name} leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <View style={s.tabBar}>
        {(['pad', 'kds', 'orders', 'menu'] as Tab[]).map((k) => (
          <TouchableOpacity
            key={k}
            style={[s.tabBtn, { backgroundColor: tab === k ? palette.primary : palette.surface }]}
            onPress={() => setTab(k)}
          >
            <Text style={[s.tabTxt, { color: tab === k ? '#FFF' : palette.text }]}>
              {k === 'pad' ? 'POS' : k === 'kds' ? `KDS (${kdsOrders.length})` : k === 'orders' ? 'Bills' : 'Menu'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={s.body}
        refreshControl={<RefreshControl refreshing={menuQ.isFetching} onRefresh={() => { void menuQ.refetch(); void kdsQ.refetch(); }} />}
      >
        {tab === 'pad' ? (
          <>
            <View style={s.rowGap}>
              {(['DINE_IN', 'TAKEAWAY'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[s.chip, { backgroundColor: orderType === t ? palette.primary : palette.surface, borderColor: palette.border }]}
                  onPress={() => setOrderType(t)}
                >
                  <Text style={{ color: orderType === t ? '#FFF' : palette.text, fontWeight: '600' }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {orderType === 'DINE_IN' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rowGap}>
                {TABLES.map((tb) => (
                  <TouchableOpacity
                    key={tb}
                    style={[s.chip, { backgroundColor: tableNumber === tb ? palette.primary : palette.surface, borderColor: palette.border }]}
                    onPress={() => setTableNumber(tb)}
                  >
                    <Text style={{ color: tableNumber === tb ? '#FFF' : palette.text }}>{tb}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : null}

            {menuItems.filter((m) => m.isAvailable !== false).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
                onPress={() => setCart((c) => ({ ...c, [item.id]: (c[item.id] ?? 0) + 1 }))}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[s.title, { color: palette.text }]}>{item.name}</Text>
                  <Text style={[s.sub, { color: palette.textMuted }]}>{inr(item.price)} · {item.isVeg === false ? 'Non-Veg' : 'Veg'}</Text>
                </View>
                <Text style={{ color: palette.primary, fontWeight: '700' }}>{cart[item.id] ? `${cart[item.id]}x` : '+ Add'}</Text>
              </TouchableOpacity>
            ))}

            <View style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <TextInput
                style={[s.input, { color: palette.text, borderColor: palette.border }]}
                placeholder="Kitchen instructions"
                value={notes}
                onChangeText={setNotes}
              />
              <Text style={[s.title, { color: palette.text }]}>Estimated Total (incl. 5% GST): {inr(preview.netPayable)}</Text>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: palette.primary, opacity: selected.length ? 1 : 0.5 }]}
                disabled={!selected.length || placeOrderMut.isPending}
                onPress={() => placeOrderMut.mutate()}
              >
                <Text style={s.whiteTxt}>Send KOT to Kitchen</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}

        {tab === 'kds' ? (
          kdsOrders.map((ord) => (
            <View key={ord.id} style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.title, { color: palette.text }]}>
                {ord.orderNumber || `#${ord.id}`} · {ord.orderType}{ord.tableNumber ? ` · ${ord.tableNumber}` : ''} ({ord.status})
              </Text>
              <Text style={[s.sub, { color: palette.textMuted }]}>
                {(ord.items ?? []).map((l) => `${l.quantity}x ${l.itemName}`).join(', ')}
              </Text>
              <View style={s.rowGap}>
                {(ord.status === 'PLACED' || ord.status === 'CONFIRMED') ? (
                  <TouchableOpacity style={[s.smBtn, { backgroundColor: palette.primary }]} onPress={() => kdsActionMut.mutate({ id: ord.id, action: 'accept' })}>
                    <Text style={s.whiteTxt}>Accept 20m</Text>
                  </TouchableOpacity>
                ) : null}
                {ord.status === 'PREPARING' ? (
                  <TouchableOpacity style={[s.smBtn, { backgroundColor: '#059669' }]} onPress={() => kdsActionMut.mutate({ id: ord.id, action: 'ready' })}>
                    <Text style={s.whiteTxt}>Mark Ready</Text>
                  </TouchableOpacity>
                ) : null}
                {ord.status !== 'READY' && ord.status !== 'CANCELLED' ? (
                  <TouchableOpacity style={[s.smBtn, { backgroundColor: '#DC2626' }]} onPress={() => kdsActionMut.mutate({ id: ord.id, action: 'reject' })}>
                    <Text style={s.whiteTxt}>Reject</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          ))
        ) : null}

        {tab === 'orders' ? (
          orders.map((ord) => (
            <View key={ord.id} style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[s.title, { color: palette.text }]}>
                {ord.orderNumber || `#${ord.id}`} · {inr(ord.totalAmount)} · {ord.paymentStatus || 'PENDING'}
              </Text>
              {ord.paymentStatus !== 'PAID' && ord.status !== 'CANCELLED' ? (
                <View style={s.rowGap}>
                  <TouchableOpacity style={[s.smBtn, { backgroundColor: palette.primary }]} onPress={() => settleMut.mutate({ id: ord.id, method: 'CASH' })}>
                    <Text style={s.whiteTxt}>Settle Cash</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.smBtn, { backgroundColor: '#059669' }]} onPress={() => settleMut.mutate({ id: ord.id, method: 'UPI' })}>
                    <Text style={s.whiteTxt}>Settle UPI</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))
        ) : null}

        {tab === 'menu' ? (
          <View style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[s.title, { color: palette.text }]}>Add Dish</Text>
            <TextInput style={[s.input, { color: palette.text, borderColor: palette.border }]} placeholder="Dish name *" value={dishName} onChangeText={setDishName} />
            <TextInput style={[s.input, { color: palette.text, borderColor: palette.border }]} placeholder="Price ₹ *" keyboardType="decimal-pad" value={dishPrice} onChangeText={setDishPrice} />
            <TouchableOpacity style={[s.btn, { backgroundColor: palette.primary }]} onPress={() => addDishMut.mutate()}>
              <Text style={s.whiteTxt}>Save Dish</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  tabBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.md, alignItems: 'center' },
  tabTxt: { fontSize: 13, fontWeight: '700' },
  body: { padding: 14, gap: 10, paddingBottom: 40 },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: RADIUS.md, padding: 12 },
  box: { borderWidth: 1, borderRadius: RADIUS.md, padding: 14, gap: 10 },
  input: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  title: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 12 },
  btn: { paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center' },
  smBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.md },
  whiteTxt: { color: '#FFF', fontWeight: '700', fontSize: 13 },
});
