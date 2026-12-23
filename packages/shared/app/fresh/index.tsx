import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { subscriptionSkipText } from '@/utils/freshNotices';
import { COLORS, SHADOWS } from '@/constants/config';
import { freshVendorService } from '@/services/freshVendorService';

const CATEGORIES = [
  'ALL',
  'VEGETABLES',
  'FRUITS',
  'CUT_VEGETABLES',
  'FRESH_BATTERS',
  'CHICKEN',
  'MUTTON',
  'SEAFOOD',
  'DAIRY',
];

const WEEKDAYS = [
  { bit: 1, label: 'M' },
  { bit: 2, label: 'T' },
  { bit: 4, label: 'W' },
  { bit: 8, label: 'Th' },
  { bit: 16, label: 'F' },
  { bit: 32, label: 'Sa' },
  { bit: 64, label: 'Su' },
];

interface CatalogVariant {
  variantId: number;
  variantName: string;
  sku: string;
  packSize: string;
  price: number;
  availableStock: number;
  inStock: boolean;
}

interface CatalogProduct {
  id: number;
  name: string;
  sku: string;
  packSize: string;
  price: number;
  imageUrl?: string;
  freshCategory?: string;
  pricingMode?: string;
  shelfLifeHours?: number;
  gradeType?: string;
  cutType?: string;
  availableStock?: number;
  inStock: boolean;
  variants?: CatalogVariant[];
}

interface CartEntry {
  productId: number;
  name: string;
  sku: string;
  packSize: string;
  price: number;
  quantity: number;
}

export default function ManaFreshScreen() {
  const router = useRouter();

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [selectedVariantSku, setSelectedVariantSku] = useState<Record<number, string>>({});
  const [pendingSubs, setPendingSubs] = useState<any[]>([]);
  const [serviceability, setServiceability] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<Record<string, CartEntry>>({});

  // Modals
  const [cartModalVisible, setCartModalVisible] = useState<boolean>(false);
  const [ordersModalVisible, setOrdersModalVisible] = useState<boolean>(false);
  const [subsModalVisible, setSubsModalVisible] = useState<boolean>(false);
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [loadingSubs, setLoadingSubs] = useState<boolean>(false);

  // Checkout form
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [deliverySlot, setDeliverySlot] = useState<string>('06:00_08:00');
  const [paymentMethod, setPaymentMethod] = useState<'WALLET' | 'COD' | 'RAZORPAY'>('WALLET');
  const [subDaysMask, setSubDaysMask] = useState<number>(21);
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStorefront = useCallback(async () => {
    setLoadError(null);
    try {
      const [catalogRes, svcRes, subOffersRes] = await Promise.all([
        freshVendorService.getStorefrontCatalog(undefined, selectedCategory, searchQuery),
        freshVendorService.resolveServiceability().catch(() => null),
        freshVendorService.getMyPendingSubstitutions().catch(() => []),
      ]);
      setProducts(Array.isArray(catalogRes) ? catalogRes : []);
      setServiceability(svcRes);
      setPendingSubs(Array.isArray(subOffersRes) ? subOffersRes : []);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load fresh storefront catalog. Pull down to retry.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStorefront();
  };

  const loadMyOrders = async () => {
    setLoadingOrders(true);
    try {
      const orders = await freshVendorService.getMyStorefrontOrders();
      setMyOrders(Array.isArray(orders) ? orders : []);
    } catch (err: any) {
      Alert.alert('Unable to Load Orders', err?.response?.data?.message || err?.message || 'Could not load orders.');
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadMySubscriptions = async () => {
    setLoadingSubs(true);
    try {
      const subs = await freshVendorService.getMyFreshSubscriptions();
      setMySubscriptions(Array.isArray(subs) ? subs : []);
    } catch (err: any) {
      Alert.alert('Unable to Load Subscriptions', err?.response?.data?.message || err?.message || 'Could not load subscriptions.');
    } finally {
      setLoadingSubs(false);
    }
  };

  const getActiveVariant = (p: CatalogProduct): CatalogVariant => {
    const chosenSku = selectedVariantSku[p.id];
    const list =
      p.variants && p.variants.length > 0
        ? p.variants
        : [
            {
              variantId: p.id,
              variantName: p.packSize || 'Standard',
              sku: p.sku,
              packSize: p.packSize || '1 pack',
              price: Number(p.price) || 0,
              availableStock: Number(p.availableStock) || 0,
              inStock: !!p.inStock,
            },
          ];
    return list.find((v) => v.sku === chosenSku) || list[0];
  };

  const addToCart = (product: CatalogProduct, variant: CatalogVariant) => {
    if (!variant.inStock) return;
    setCart((prev) => {
      const current = prev[variant.sku]?.quantity || 0;
      return {
        ...prev,
        [variant.sku]: {
          productId: product.id,
          name: product.name,
          sku: variant.sku,
          packSize: variant.packSize,
          price: Number(variant.price) || 0,
          quantity: current + 1,
        },
      };
    });
  };

  const removeFromCart = (sku: string) => {
    setCart((prev) => {
      const current = prev[sku]?.quantity || 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[sku];
        return next;
      }
      return {
        ...prev,
        [sku]: { ...prev[sku], quantity: current - 1 },
      };
    });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.variants || []).some((v) => v.sku.toLowerCase().includes(q))
    );
  }, [products, searchQuery]);

  const cartItemsList = useMemo(() => Object.values(cart), [cart]);
  const cartTotalItems = useMemo(
    () => cartItemsList.reduce((acc, item) => acc + item.quantity, 0),
    [cartItemsList]
  );
  const cartSubtotal = useMemo(
    () => cartItemsList.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cartItemsList]
  );
  const effectiveDeliveryFee = useMemo(() => {
    if (!serviceability?.serviceable || !serviceability?.deliveryFee) return 0;
    if (serviceability.freeDeliveryAbove && cartSubtotal >= Number(serviceability.freeDeliveryAbove)) return 0;
    return Number(serviceability.deliveryFee) || 0;
  }, [serviceability, cartSubtotal]);
  const cartTotalAmount = cartSubtotal + (cartItemsList.length > 0 ? effectiveDeliveryFee : 0);

  // Card and UPI orders are paid on the shared checkout (Cashfree, Mana Pay…), priced by the server.
  const initiatePendingGatewayPayment = (orderId: number, orderNumber: string, totalAmount?: number) => {
    setOrdersModalVisible(false);
    router.push({
      pathname: '/payments/checkout',
      params: {
        referenceType: 'MARKETPLACE_ORDER',
        referenceId: String(orderId),
        title: `Mana Fresh order ${orderNumber}`,
        amount: String(Number(totalAmount ?? 0)),
        doneRoute: '/fresh',
        doneLabel: 'Back to Mana Fresh',
        successText: 'Your order is confirmed. You will get the handover OTP before delivery.',
      },
    } as never);
  };

  const handleCheckout = async () => {
    if (cartItemsList.length === 0) return;
    if (!deliveryAddress.trim()) {
      Alert.alert('Address Required', 'Please enter your delivery tower & flat number.');
      return;
    }
    if (serviceability?.minOrderAmount && cartSubtotal < Number(serviceability.minOrderAmount)) {
      Alert.alert('Minimum Order', `Minimum order amount is ₹${serviceability.minOrderAmount}.`);
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await freshVendorService.checkoutStorefront({
        items: cartItemsList.map((c) => ({
          vendorProductId: c.productId,
          skuId: c.sku,
          quantity: c.quantity,
        })),
        deliveryAddress: deliveryAddress.trim(),
        deliverySlot,
        paymentMethod,
      });
      setCart({});
      setCartModalVisible(false);
      if (res.paymentRequired) {
        initiatePendingGatewayPayment(res.orderId, res.orderNumber, res.totalAmount);
      } else {
        Alert.alert(
          'Order Confirmed!',
          `Order ${res.orderNumber} (${res.paymentStatus}). Handover OTP: ${res.handoverOtp}.`,
          [
            {
              text: 'View My Orders',
              onPress: () => {
                setOrdersModalVisible(true);
                loadMyOrders();
              },
            },
            { text: 'Done' },
          ]
        );
      }
      await loadStorefront();
    } catch (err: any) {
      Alert.alert(
        'Checkout Failed',
        err?.response?.data?.message || err?.message || 'Unable to place order right now.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCreateSubscriptionFromCart = async () => {
    if (cartItemsList.length === 0) return;
    if (!deliveryAddress.trim()) {
      Alert.alert('Address Required', 'Please enter your delivery tower & flat number.');
      return;
    }
    if (subDaysMask <= 0) {
      Alert.alert('Select Days', 'Choose at least one weekday.');
      return;
    }
    setSubmittingOrder(true);
    try {
      await freshVendorService.createFreshSubscription({
        deliveryDaysMask: subDaysMask,
        deliverySlot,
        deliveryAddress: deliveryAddress.trim(),
        items: cartItemsList.map((c) => ({
          vendorProductId: c.productId,
          skuId: c.sku,
          quantity: c.quantity,
        })),
      });
      setCart({});
      setCartModalVisible(false);
      Alert.alert('Subscription Created', 'Your recurring Mana Fresh schedule is active.');
      setSubsModalVisible(true);
      await loadMySubscriptions();
    } catch (err: any) {
      Alert.alert('Subscription Failed', err?.response?.data?.message || err?.message || 'Could not create subscription.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCancelOrder = (orderId: number) => {
    Alert.alert('Cancel Order', 'Cancel this Fresh order and restore reserved stock?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          try {
            await freshVendorService.cancelStorefrontOrder(orderId, 'Cancelled from mobile app');
            await loadMyOrders();
            await loadStorefront();
            Alert.alert('Cancelled', 'Order cancelled and stock released.');
          } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message || err?.message || 'Could not cancel order.');
          }
        },
      },
    ]);
  };

  const handleRespondSubOffer = async (offerRef: string, decision: 'ACCEPT' | 'CANCEL_ITEM' | 'FULL_REFUND') => {
    try {
      await freshVendorService.respondToSubstitutionOffer(offerRef, decision);
      await loadStorefront();
      Alert.alert('Updated', 'Substitution response saved.');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to respond.');
    }
  };

  const formatDaysMask = (mask: number) =>
    WEEKDAYS.filter((d) => (mask & d.bit) !== 0)
      .map((d) => d.label)
      .join(' ') || 'Custom';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerIconBtn} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Mana Fresh</Text>
          <View style={styles.locBadge}>
            <Ionicons name="leaf" size={12} color="#059669" />
            <Text style={styles.locText}>
              {serviceability?.serviceable ? `${serviceability.cityName} · ${serviceability.zoneName}` : 'Hyperlocal Storefront'}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => {
              setSubsModalVisible(true);
              loadMySubscriptions();
            }}
            hitSlop={8}
          >
            <Ionicons name="calendar-outline" size={20} color={COLORS.text} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => {
              setOrdersModalVisible(true);
              loadMyOrders();
            }}
            hitSlop={8}
          >
            <Ionicons name="receipt-outline" size={20} color={COLORS.text} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerIconBtn, styles.cartIconBtn]}
            onPress={() => setCartModalVisible(true)}
            hitSlop={8}
          >
            <Ionicons name="cart-outline" size={22} color="#059669" />
            {cartTotalItems > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartTotalItems}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.mainScroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Banner */}
        <View style={styles.bannerPromo}>
          <View style={{ flex: 1 }}>
            <View style={styles.tagWrap}>
              <Text style={styles.tagText}>
                {serviceability?.serviceable
                  ? `ETA ${serviceability.estimatedDeliveryMinutes ?? 45} MINS`
                  : 'FARM & HUB ROUTED'}
              </Text>
            </View>
            <Text style={styles.bannerHeadline}>Fresh Produce, Cuts & Batters</Text>
            <Text style={styles.bannerDesc}>
              {serviceability?.serviceable
                ? `Free delivery above ₹${serviceability.freeDeliveryAbove ?? 499} • Min order ₹${serviceability.minOrderAmount ?? 99}`
                : 'Auto-routed from nearest MANA dark store & verified community hubs.'}
            </Text>
          </View>
          <Text style={styles.bannerEmoji}>🥬</Text>
        </View>

        {/* Pending Substitution Offers */}
        {pendingSubs.length > 0 && (
          <View style={styles.subAlertCard}>
            <Text style={styles.subAlertTitle}>Pending Substitution Offer</Text>
            {pendingSubs.map((offer) => (
              <View key={offer.offerRef} style={{ marginTop: 6 }}>
                <Text style={styles.subAlertBody}>{offer.notificationMessage}</Text>
                <View style={styles.subAlertActions}>
                  <TouchableOpacity
                    style={[styles.subActionBtn, { backgroundColor: '#059669' }]}
                    onPress={() => handleRespondSubOffer(offer.offerRef, 'ACCEPT')}
                  >
                    <Text style={styles.subActionText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.subActionBtn, { backgroundColor: '#64748B' }]}
                    onPress={() => handleRespondSubOffer(offer.offerRef, 'CANCEL_ITEM')}
                  >
                    <Text style={styles.subActionText}>Cancel Item</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.subActionBtn, { backgroundColor: '#DC2626' }]}
                    onPress={() => handleRespondSubOffer(offer.offerRef, 'FULL_REFUND')}
                  >
                    <Text style={styles.subActionText}>Full Refund</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Quick Links */}
        <View style={styles.quickLinksRow}>
          <TouchableOpacity
            style={[styles.quickLinkCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
            onPress={() => router.push('/fresh-kitchen' as any)}
          >
            <Ionicons name="restaurant-outline" size={18} color="#059669" />
            <Text style={[styles.quickLinkText, { color: '#047857' }]}>Fresh Kitchen</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickLinkCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}
            onPress={() => router.push('/daily-basket' as any)}
          >
            <Ionicons name="basket-outline" size={18} color="#2563EB" />
            <Text style={[styles.quickLinkText, { color: '#1D4ED8' }]}>Daily Basket</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickLinkCard, { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' }]}
            onPress={() => {
              setSubsModalVisible(true);
              loadMySubscriptions();
            }}
          >
            <Ionicons name="repeat-outline" size={18} color="#9333EA" />
            <Text style={[styles.quickLinkText, { color: '#7E22CE' }]}>Subscriptions</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search batter, vegetables, chicken, SKU..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Categories */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>
                  {cat.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Catalog */}
        <View style={styles.catalogHeader}>
          <Text style={styles.sectionTitle}>
            {selectedCategory === 'ALL' ? 'Storefront Catalog' : selectedCategory.replace('_', ' ')} ({filteredProducts.length})
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.loadingText}>Fetching Fresh storefront...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.emptyBox}>
            <Ionicons name="alert-circle-outline" size={44} color="#DC2626" />
            <Text style={styles.emptyTitle}>Unable to load storefront</Text>
            <Text style={styles.emptySub}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => {
                setLoading(true);
                void loadStorefront();
              }}
              style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, backgroundColor: '#059669' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="leaf-outline" size={44} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No products found</Text>
            <Text style={styles.emptySub}>Try another category or pull down to refresh.</Text>
          </View>
        ) : (
          <View style={styles.productGrid}>
            {filteredProducts.map((product) => {
              const activeVar = getActiveVariant(product);
              const qtyInCart = cart[activeVar.sku]?.quantity || 0;
              const variants = product.variants && product.variants.length > 0 ? product.variants : [activeVar];

              return (
                <View key={product.id} style={styles.productCard}>
                  {product.imageUrl ? (
                    <Image source={{ uri: product.imageUrl }} style={styles.productImage} resizeMode="cover" />
                  ) : (
                    <View style={styles.productImageFallback}>
                      <Ionicons name="leaf" size={28} color="#10B981" />
                    </View>
                  )}
                  <View style={styles.productInfo}>
                    <Text style={styles.productCategory}>
                      {product.freshCategory || 'FRESH'}
                      {product.shelfLifeHours ? ` · ${product.shelfLifeHours}h` : ''}
                    </Text>
                    <Text style={styles.productName} numberOfLines={2}>
                      {product.name}
                    </Text>
                    <Text style={styles.productUnit}>
                      {activeVar.packSize} · {activeVar.inStock ? `${activeVar.availableStock} left` : 'Sold out'}
                    </Text>

                    {variants.length > 1 && (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                          {variants.map((v) => (
                            <TouchableOpacity
                              key={v.sku}
                              onPress={() => setSelectedVariantSku((prev) => ({ ...prev, [product.id]: v.sku }))}
                              style={[
                                styles.variantChip,
                                activeVar.sku === v.sku && styles.variantChipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.variantChipText,
                                  activeVar.sku === v.sku && styles.variantChipTextActive,
                                ]}
                              >
                                {v.packSize}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </ScrollView>
                    )}

                    <View style={styles.priceRow}>
                      <Text style={styles.priceText}>₹{Number(activeVar.price).toFixed(0)}</Text>
                      {qtyInCart === 0 ? (
                        <TouchableOpacity
                          disabled={!activeVar.inStock}
                          style={[styles.addBtn, !activeVar.inStock && { backgroundColor: '#CBD5E1' }]}
                          onPress={() => addToCart(product, activeVar)}
                        >
                          <Ionicons name="add" size={14} color="#FFFFFF" />
                          <Text style={styles.addBtnText}>{activeVar.inStock ? 'ADD' : 'OUT'}</Text>
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.stepperWrap}>
                          <TouchableOpacity style={styles.stepperBtn} onPress={() => removeFromCart(activeVar.sku)}>
                            <Ionicons name="remove" size={14} color="#059669" />
                          </TouchableOpacity>
                          <Text style={styles.stepperQty}>{qtyInCart}</Text>
                          <TouchableOpacity style={styles.stepperBtn} onPress={() => addToCart(product, activeVar)}>
                            <Ionicons name="add" size={14} color="#059669" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating Cart Bar */}
      {cartTotalItems > 0 && (
        <View style={styles.floatingBar}>
          <View>
            <Text style={styles.floatingBarTitle}>
              {cartTotalItems} item{cartTotalItems > 1 ? 's' : ''} selected
            </Text>
            <Text style={styles.floatingBarPrice}>₹{cartTotalAmount.toFixed(0)}</Text>
          </View>
          <TouchableOpacity style={styles.checkoutBtn} onPress={() => setCartModalVisible(true)}>
            <Text style={styles.checkoutBtnText}>View Cart & Pay</Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Checkout Modal */}
      <Modal
        visible={cartModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCartModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.cartModalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Fresh Checkout</Text>
                <Text style={styles.modalSub}>Auto-routed from nearest dark store & hub</Text>
              </View>
              <TouchableOpacity onPress={() => setCartModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.cartItemsList} showsVerticalScrollIndicator={false}>
              {cartItemsList.map((item) => (
                <View key={item.sku} style={styles.cartItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cartItemName}>{item.name}</Text>
                    <Text style={styles.cartItemSub}>
                      {item.packSize} · ₹{item.price}
                    </Text>
                  </View>
                  <View style={styles.stepperWrap}>
                    <TouchableOpacity style={styles.stepperBtn} onPress={() => removeFromCart(item.sku)}>
                      <Ionicons name="remove" size={14} color="#059669" />
                    </TouchableOpacity>
                    <Text style={styles.stepperQty}>{item.quantity}</Text>
                    <TouchableOpacity
                      style={styles.stepperBtn}
                      onPress={() =>
                        setCart((prev) => ({
                          ...prev,
                          [item.sku]: { ...item, quantity: item.quantity + 1 },
                        }))
                      }
                    >
                      <Ionicons name="add" size={14} color="#059669" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.cartItemTotal}>₹{(item.price * item.quantity).toFixed(0)}</Text>
                </View>
              ))}

              <View style={styles.divider} />

              <Text style={styles.inputLabel}>Delivery Tower & Flat *</Text>
              <TextInput
                style={styles.input}
                value={deliveryAddress}
                onChangeText={setDeliveryAddress}
                placeholder="e.g. Tower A - 402"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.inputLabel}>Preferred Delivery Slot</Text>
              <View style={styles.slotRow}>
                {[
                  { id: '06:00_08:00', label: '6–8 AM' },
                  { id: '08:00_10:00', label: '8–10 AM' },
                  { id: '18:00_20:00', label: '6–8 PM' },
                ].map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.slotChip, deliverySlot === s.id && styles.slotChipActive]}
                    onPress={() => setDeliverySlot(s.id)}
                  >
                    <Text style={[styles.slotText, deliverySlot === s.id && styles.slotTextActive]}>
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Payment Method</Text>
              <View style={styles.slotRow}>
                {[
                  { id: 'WALLET', label: 'Wallet' },
                  { id: 'COD', label: 'COD' },
                  { id: 'RAZORPAY', label: 'UPI/Card' },
                ].map((pm) => (
                  <TouchableOpacity
                    key={pm.id}
                    style={[styles.slotChip, paymentMethod === pm.id && styles.slotChipActive]}
                    onPress={() => setPaymentMethod(pm.id as any)}
                  >
                    <Text style={[styles.slotText, paymentMethod === pm.id && styles.slotTextActive]}>
                      {pm.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryVal}>₹{cartSubtotal.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Delivery Fee</Text>
                  <Text style={styles.summaryVal}>
                    {effectiveDeliveryFee === 0 ? 'FREE' : `₹${effectiveDeliveryFee.toFixed(2)}`}
                  </Text>
                </View>
                <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                  <Text style={styles.summaryTotalLabel}>Total Payable</Text>
                  <Text style={styles.summaryTotalVal}>₹{cartTotalAmount.toFixed(2)}</Text>
                </View>
              </View>

              <Text style={styles.inputLabel}>Or Schedule Recurring Subscription Days</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {WEEKDAYS.map((d) => {
                  const active = (subDaysMask & d.bit) !== 0;
                  return (
                    <TouchableOpacity
                      key={d.bit}
                      onPress={() => setSubDaysMask((prev) => (active ? prev & ~d.bit : prev | d.bit))}
                      style={[styles.variantChip, active && styles.variantChipActive]}
                    >
                      <Text style={[styles.variantChipText, active && styles.variantChipTextActive]}>{d.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.placeOrderBtn, submittingOrder && { opacity: 0.7 }]}
              onPress={handleCheckout}
              disabled={submittingOrder || cartItemsList.length === 0}
            >
              {submittingOrder ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Text style={styles.placeOrderText}>Checkout · ₹{cartTotalAmount.toFixed(0)}</Text>
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.subSaveBtn}
              onPress={handleCreateSubscriptionFromCart}
              disabled={submittingOrder || cartItemsList.length === 0}
            >
              <Text style={styles.subSaveBtnText}>Save Cart as Recurring Subscription</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* My Fresh Orders Modal */}
      <Modal
        visible={ordersModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setOrdersModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.cartModalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Fresh Orders</Text>
              <TouchableOpacity onPress={() => setOrdersModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {loadingOrders ? (
              <ActivityIndicator size="large" color="#059669" style={{ padding: 40 }} />
            ) : myOrders.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="receipt-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No Fresh orders yet</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {myOrders.map((order) => (
                  <View key={order.orderId} style={styles.orderCard}>
                    <View style={styles.orderCardHeader}>
                      <View>
                        <Text style={styles.orderCardTitle}>{order.orderNumber}</Text>
                        <Text style={styles.orderCardSlot}>
                          {order.deliveryAddress} · {order.deliverySlot}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.orderStatusBadge,
                          order.status === 'DELIVERED'
                            ? styles.badgeDelivered
                            : order.status === 'CANCELLED' || order.status === 'REFUNDED'
                              ? styles.badgeCancelled
                              : styles.badgePending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.orderStatusText,
                            order.status === 'DELIVERED'
                              ? styles.textDelivered
                              : order.status === 'CANCELLED' || order.status === 'REFUNDED'
                                ? styles.textCancelled
                                : styles.textPending,
                          ]}
                        >
                          {order.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.orderItemsCount}>
                      {order.items?.length || 0} item(s) · ₹{Number(order.totalAmount).toFixed(2)} ({order.paymentMethod}/
                      {order.paymentStatus})
                    </Text>
                    {order.handoverOtp ? (
                      <Text style={{ fontSize: 12, color: '#B45309', fontWeight: '700', marginTop: 4 }}>
                        Handover OTP: {order.handoverOtp}
                      </Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
                      {order.status === 'PENDING' && order.paymentStatus === 'PENDING' && order.paymentMethod !== 'COD' && (
                        <TouchableOpacity onPress={() => initiatePendingGatewayPayment(order.orderId, order.orderNumber, order.totalAmount)}>
                          <Text style={{ color: '#059669', fontSize: 12, fontWeight: '700' }}>Complete Payment</Text>
                        </TouchableOpacity>
                      )}
                      {(order.status === 'PENDING' || order.status === 'CONFIRMED') && (
                        <TouchableOpacity onPress={() => handleCancelOrder(order.orderId)}>
                          <Text style={styles.cancelBtnText}>Cancel Order</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Subscriptions Modal */}
      <Modal
        visible={subsModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSubsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.cartModalContainer, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Fresh Subscriptions</Text>
              <TouchableOpacity onPress={() => setSubsModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {loadingSubs ? (
              <ActivityIndicator size="large" color="#059669" style={{ padding: 40 }} />
            ) : mySubscriptions.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="calendar-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No recurring Fresh subscriptions</Text>
                <Text style={styles.emptySub}>Add items to cart and tap "Save Cart as Recurring Subscription".</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {mySubscriptions.map((sub) => (
                  <View key={sub.id} style={styles.orderCard}>
                    <View style={styles.orderCardHeader}>
                      <View>
                        <Text style={styles.orderCardTitle}>
                          Sub #{sub.id} · {formatDaysMask(sub.deliveryDaysMask)}
                        </Text>
                        <Text style={styles.orderCardSlot}>
                          {sub.deliveryAddress} · {sub.deliverySlot}
                        </Text>
                      </View>
                      <View style={[styles.orderStatusBadge, styles.badgeDelivered]}>
                        <Text style={[styles.orderStatusText, styles.textDelivered]}>{sub.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.orderItemsCount}>
                      ₹{Number(sub.dailyTotalAmount || 0).toFixed(2)} / delivery · {sub.items?.length || 0} item(s)
                    </Text>
                    {sub.lastSkippedOn && sub.status === 'ACTIVE' && (
                      <View style={styles.skipNotice}>
                        <Ionicons name="alert-circle-outline" size={16} color="#B45309" />
                        <Text style={styles.skipNoticeText}>
                          {subscriptionSkipText(sub.lastSkippedOn, sub.lastSkipReason)}
                        </Text>
                      </View>
                    )}
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                      {sub.status === 'ACTIVE' && (
                        <TouchableOpacity
                          onPress={async () => {
                            await freshVendorService.pauseFreshSubscription(sub.id);
                            await loadMySubscriptions();
                          }}
                        >
                          <Text style={{ color: '#D97706', fontWeight: '700', fontSize: 12 }}>Pause</Text>
                        </TouchableOpacity>
                      )}
                      {sub.status === 'PAUSED' && (
                        <TouchableOpacity
                          onPress={async () => {
                            await freshVendorService.resumeFreshSubscription(sub.id);
                            await loadMySubscriptions();
                          }}
                        >
                          <Text style={{ color: '#059669', fontWeight: '700', fontSize: 12 }}>Resume</Text>
                        </TouchableOpacity>
                      )}
                      {sub.status !== 'CANCELLED' && (
                        <TouchableOpacity
                          onPress={async () => {
                            await freshVendorService.cancelFreshSubscription(sub.id);
                            await loadMySubscriptions();
                          }}
                        >
                          <Text style={{ color: '#DC2626', fontWeight: '700', fontSize: 12 }}>Cancel</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  skipNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  skipNoticeText: { flex: 1, color: '#92400E', fontSize: 12, lineHeight: 17 },

  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartIconBtn: { backgroundColor: '#ECFDF5' },
  headerCenter: { alignItems: 'center', flex: 1, paddingHorizontal: 6 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  locBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locText: { fontSize: 11, fontWeight: '600', color: '#059669' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#059669',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  mainScroll: { flex: 1 },
  bannerPromo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#065F46',
    margin: 16,
    padding: 16,
    borderRadius: 16,
    ...SHADOWS.sm,
  },
  tagWrap: {
    backgroundColor: '#10B981',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  tagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  bannerHeadline: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  bannerDesc: { fontSize: 12, color: '#D1FAE5', marginTop: 4 },
  bannerEmoji: { fontSize: 40, marginLeft: 12 },
  subAlertCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  subAlertTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  subAlertBody: { fontSize: 12, color: '#78350F', marginBottom: 8 },
  subAlertActions: { flexDirection: 'row', gap: 8 },
  subActionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  subActionText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  quickLinksRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  quickLinkCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickLinkText: { fontSize: 12, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  categoryScroll: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  categoryChipText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  categoryChipTextActive: { color: '#FFFFFF' },
  catalogHeader: { paddingHorizontal: 16, marginVertical: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  loadingText: { marginTop: 10, fontSize: 13, color: '#64748B' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#475569', marginTop: 10 },
  emptySub: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 10,
  },
  productCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...SHADOWS.sm,
  },
  productImage: { width: '100%', height: 110 },
  productImageFallback: {
    width: '100%',
    height: 110,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: { padding: 10 },
  productCategory: { fontSize: 10, fontWeight: '700', color: '#059669', textTransform: 'uppercase' },
  productName: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 2, height: 36 },
  productUnit: { fontSize: 11, color: '#64748B', marginTop: 2 },
  variantChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  variantChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  variantChipText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  variantChipTextActive: { color: '#FFFFFF' },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  priceText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  stepperBtn: { paddingHorizontal: 7, paddingVertical: 4 },
  stepperQty: { fontSize: 12, fontWeight: '700', color: '#065F46', minWidth: 16, textAlign: 'center' },
  floatingBar: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...SHADOWS.md,
  },
  floatingBarTitle: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  floatingBarPrice: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginTop: 2 },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  checkoutBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  cartModalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cartItemsList: { maxHeight: 380 },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cartItemName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  cartItemSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cartItemTotal: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginLeft: 12, minWidth: 45, textAlign: 'right' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 14 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 10, marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  slotRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  slotChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  slotChipActive: { borderColor: '#059669', backgroundColor: '#ECFDF5' },
  slotText: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  slotTextActive: { color: '#065F46', fontWeight: '700' },
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 },
  summaryLabel: { fontSize: 13, color: '#64748B' },
  summaryVal: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  summaryTotalRow: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 8, marginTop: 6 },
  summaryTotalLabel: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  summaryTotalVal: { fontSize: 16, fontWeight: '800', color: '#059669' },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 14,
  },
  placeOrderText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  subSaveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  subSaveBtnText: { color: '#059669', fontSize: 13, fontWeight: '700' },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orderCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  orderCardSlot: { fontSize: 12, color: '#64748B', marginTop: 2 },
  orderStatusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeDelivered: { backgroundColor: '#ECFDF5' },
  badgeCancelled: { backgroundColor: '#FEE2E2' },
  orderStatusText: { fontSize: 11, fontWeight: '700' },
  textPending: { color: '#D97706' },
  textDelivered: { color: '#059669' },
  textCancelled: { color: '#DC2626' },
  orderItemsCount: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 8 },
  cancelBtn: { marginTop: 10, alignSelf: 'flex-start' },
  cancelBtnText: { color: '#EF4444', fontSize: 12, fontWeight: '700' },
});
