import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  ScrollView, Alert, ActivityIndicator, Platform, Modal,
} from 'react-native';
import TryOnFitEditor from '@/components/jewellery/TryOnFitEditor';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SPACING, RADIUS } from '@/constants/config';
import {
  jewelleryService,
  JewelleryProduct,
} from '@/services/jewelleryService';

// ── Types ──────────────────────────────────────────────────────────────────
type ViewMode = 'SELECT' | 'FIT';

const BODY_PART_LABELS: Record<string, string> = {
  EARRINGS:    'Ears & Face',
  NECKLACE:    'Neck',
  RING:        'Hand & Finger',
  BANGLE:      'Wrist',
  BRACELET:    'Wrist',
  MAANG_TIKKA: 'Forehead',
  PENDANT:     'Neck',
};

// ── Component ──────────────────────────────────────────────────────────────
export default function JewelleryTryOnScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { productId } = useLocalSearchParams<{ productId?: string }>();

  const [viewMode, setViewMode] = useState<ViewMode>('SELECT');
  const [selectedProduct, setSelectedProduct] = useState<JewelleryProduct | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'camera' | 'gallery' | null>(null);

  // ── Data ─────────────────────────────────────────────────────────────────
  const { data: products = [], isLoading: loadingProducts } = useQuery({
    queryKey: ['jewellery-tryon-products'],
    queryFn: () => jewelleryService.getProducts(),
  });

  const tryOnEligibleProducts = React.useMemo(() => {
    const withArAsset = products.filter((p) => p.tryOnAssetUrl);
    if (withArAsset.length > 0) return withArAsset;
    return products.filter((p) => (p.imageUrls?.length ?? 0) > 0);
  }, [products]);

  React.useEffect(() => {
    if (productId && products.length > 0) {
      const found = products.find((p) => String(p.id) === String(productId));
      if (found) setSelectedProduct(found);
    }
  }, [productId, products]);

  // ── Wishlist ──────────────────────────────────────────────────────────────
  const wishlistMutation = useMutation({
    mutationFn: () => jewelleryService.addToWishlist(selectedProduct!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jewellery-wishlist'] });
      Alert.alert('Saved!', `${selectedProduct?.name} added to your wishlist.`);
    },
    onError: () => Alert.alert('Error', 'Could not save to wishlist. Try again.'),
  });

  // ── Drag-and-fit: the photo stays on this phone ───────────────────────────
  const openFit = useCallback((localUri: string) => {
    if (!selectedProduct) return;
    setPhotoUri(localUri);
    setViewMode('FIT');
    // Counts the try-on for the jeweller's statistics; no photo is sent.
    jewelleryService.startTryOnSession({ productId: selectedProduct.id, mode: 'PHOTO', platform: Platform.OS })
      .catch(() => undefined);
  }, [selectedProduct]);

  // ── Photo pickers gated by consent ────────────────────────────────────────
  const executeAfterConsent = useCallback(async (action: 'camera' | 'gallery') => {
    if (action === 'gallery') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Allow access to your photo library to try on jewellery.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]) openFit(res.assets[0].uri);
    } else {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Allow camera access to take a photo for try-on.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]) openFit(res.assets[0].uri);
    }
  }, [openFit]);

  const requestConsent = useCallback((action: 'camera' | 'gallery') => {
    if (!selectedProduct) {
      Alert.alert('Select Product', 'Please select a jewellery item first.');
      return;
    }
    setPendingAction(action);
    setConsentVisible(true);
  }, [selectedProduct]);

  const handleConsentAccept = useCallback(() => {
    setConsentVisible(false);
    if (pendingAction) executeAfterConsent(pendingAction);
  }, [pendingAction, executeAfterConsent]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleLiveAR = () =>
    Alert.alert(
      'Live AR Coming Soon',
      'Live AR try-on requires the MirrAR SDK integration. Use Photo mode for now.',
      [{ text: 'Use Photo Mode', onPress: () => requestConsent('camera') }]
    );

  const handleSaveLook = () => {
    if (!selectedProduct) return;
    wishlistMutation.mutate();
  };

  const handleBookVisit = () => {
    if (!selectedProduct) return;
    router.push({ pathname: '/jewellery/appointments', params: { vendorId: selectedProduct.vendorId } });
  };

  const handleReset = () => {
    setViewMode('SELECT');
    setPhotoUri(null);
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Virtual Try-On Studio</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Studio */}
      <View style={styles.studioArea}>
        {viewMode === 'SELECT' && (
          <View style={styles.selectPrompt}>
            <Ionicons name="diamond" size={52} color="#C7D2FE" />
            <Text style={styles.selectTitle}>
              {selectedProduct ? `Try on ${selectedProduct.name}` : 'Choose a Jewellery Item'}
            </Text>
            <Text style={styles.selectSub}>
              {selectedProduct
                ? 'Take or upload a photo to see how it looks on you.'
                : 'Select from the carousel below, then take or upload a photo.'}
            </Text>
            <View style={styles.modeButtons}>
              <TouchableOpacity style={styles.modeBtn} onPress={() => requestConsent('camera')}>
                <Ionicons name="camera" size={20} color="#FFFFFF" />
                <Text style={styles.modeBtnText}>Take Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modeBtn} onPress={() => requestConsent('gallery')}>
                <Ionicons name="images" size={20} color="#FFFFFF" />
                <Text style={styles.modeBtnText}>Upload Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modeBtn, styles.arBtn]} onPress={handleLiveAR}>
                <Ionicons name="videocam" size={20} color="#FFFFFF" />
                <Text style={styles.modeBtnText}>Live AR</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {viewMode === 'FIT' && photoUri && selectedProduct && (
          <TryOnFitEditor
            photoUri={photoUri}
            overlayUri={selectedProduct.tryOnAssetUrl || selectedProduct.imageUrls?.[0] || ''}
            hasTryOnImage={!!selectedProduct.tryOnAssetUrl}
            category={selectedProduct.category}
            productName={selectedProduct.name}
            priceLabel={`₹${selectedProduct.totalPrice.toLocaleString('en-IN')}`}
            onRetake={handleReset}
            onSaveLook={handleSaveLook}
            savingLook={wishlistMutation.isPending}
            onBookVisit={handleBookVisit}
          />
        )}
      </View>

      {/* Product carousel — visible only in SELECT mode */}
      {viewMode === 'SELECT' && (
        <View style={styles.carousel}>
          <Text style={styles.carouselTitle}>Try-On Ready Items</Text>
          {loadingProducts ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 8 }} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: 10 }}>
              {tryOnEligibleProducts.map((product) => {
                const active = String(selectedProduct?.id) === String(product.id);
                return (
                  <TouchableOpacity key={product.id}
                    style={[styles.carouselCard, active && styles.carouselCardActive]}
                    onPress={() => setSelectedProduct(product)}>
                    {product.imageUrls?.[0]
                      ? <Image source={{ uri: product.imageUrls[0] }} style={styles.carouselImg} />
                      : <View style={styles.carouselPlaceholder}><Ionicons name="diamond-outline" size={24} color="#C7D2FE" /></View>}
                    <Text style={[styles.carouselName, active && { color: COLORS.primary }]} numberOfLines={1}>
                      {product.name}
                    </Text>
                    <Text style={styles.carouselPrice}>₹{product.totalPrice.toLocaleString('en-IN')}</Text>
                    <View style={styles.bodyChip}>
                      <Text style={styles.bodyChipText}>{BODY_PART_LABELS[product.category] ?? 'Body'}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              {tryOnEligibleProducts.length === 0 && !loadingProducts && (
                <View style={{ padding: 16 }}>
                  <Text style={{ color: '#94A3B8', fontSize: 12 }}>No try-on items yet. Check back soon!</Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      )}

      {/* ── DPDP Consent Modal ─────────────────────────────────────── */}
      <Modal visible={consentVisible} transparent animationType="slide">
        <View style={styles.consentBackdrop}>
          <View style={styles.consentSheet}>
            <View style={styles.consentHandle} />
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <Ionicons name="shield-checkmark" size={36} color="#059669" />
            </View>
            <Text style={styles.consentTitle}>Your Photo, Your Privacy</Text>
            <Text style={styles.consentBody}>
              Your photo is used <Text style={{ fontWeight: '800', color: '#0F172A' }}>only to preview jewellery</Text> on
              your image, and it <Text style={{ fontWeight: '800', color: '#0F172A' }}>stays on this phone</Text>.
              It leaves the phone only if you choose Share.
            </Text>
            {[
              { icon: 'phone-portrait-outline', text: 'Not uploaded to Mana or the jeweller' },
              { icon: 'person-remove-outline',  text: 'Not used for identity / face recognition' },
              { icon: 'share-social-outline',   text: 'Shared only when you tap Share' },
            ].map((b) => (
              <View key={b.icon} style={styles.consentRow}>
                <Ionicons name={b.icon as any} size={16} color="#059669" />
                <Text style={styles.consentRowText}>{b.text}</Text>
              </View>
            ))}
            <TouchableOpacity style={styles.consentAccept} onPress={handleConsentAccept}>
              <Text style={styles.consentAcceptText}>I Understand – Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.consentDecline} onPress={() => { setConsentVisible(false); setPendingAction(null); }}>
              <Text style={styles.consentDeclineText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:             { flex: 1, backgroundColor: '#F8FAFC' },
  header:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingBottom: 12, paddingHorizontal: SPACING.md, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: '#E2E8F0' },
  navBtn:           { padding: 6 },
  headerTitle:      { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  studioArea:       { flex: 1, backgroundColor: '#0F172A' },

  // SELECT
  selectPrompt:     { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg, gap: 12 },
  selectTitle:      { fontSize: 17, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  selectSub:        { fontSize: 12, color: '#94A3B8', textAlign: 'center', lineHeight: 18 },
  modeButtons:      { flexDirection: 'row', gap: 10, marginTop: 10 },
  modeBtn:          { alignItems: 'center', gap: 5, backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 12, borderRadius: RADIUS.md },
  modeBtnText:      { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  arBtn:            { backgroundColor: '#4F46E5' },

  // LOADING (upload/processing)

  // RESULT

  // ERROR

  // Carousel
  carousel:         { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: '#E2E8F0', paddingVertical: 12 },
  carouselTitle:    { fontSize: 11, fontWeight: '800', color: '#64748B', paddingHorizontal: SPACING.md, marginBottom: 8 },
  carouselCard:     { width: 100, borderRadius: RADIUS.md, overflow: 'hidden', borderWidth: 2, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  carouselCardActive:{ borderColor: COLORS.primary },
  carouselImg:      { width: '100%', height: 80, resizeMode: 'cover' },
  carouselPlaceholder: { width: '100%', height: 80, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  carouselName:     { fontSize: 10, fontWeight: '700', color: '#0F172A', padding: 4, paddingBottom: 0 },
  carouselPrice:    { fontSize: 9, color: '#B45309', fontWeight: '700', paddingHorizontal: 4 },
  bodyChip:         { backgroundColor: COLORS.primary, margin: 4, paddingHorizontal: 5, paddingVertical: 2, borderRadius: RADIUS.full, alignSelf: 'flex-start' },
  bodyChipText:     { color: '#FFFFFF', fontSize: 8, fontWeight: '800' },

  // Consent
  consentBackdrop:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  consentSheet:     { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: SPACING.lg, paddingBottom: 40, paddingTop: 16 },
  consentHandle:    { width: 40, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  consentTitle:     { fontSize: 17, fontWeight: '900', color: '#0F172A', textAlign: 'center', marginBottom: 8 },
  consentBody:      { fontSize: 13, color: '#475569', lineHeight: 20, textAlign: 'center', marginBottom: 16 },
  consentRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  consentRowText:   { fontSize: 13, color: '#334155' },
  consentAccept:    { backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: RADIUS.md, alignItems: 'center', marginTop: 12, marginBottom: 8 },
  consentAcceptText:{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  consentDecline:   { paddingVertical: 10, alignItems: 'center' },
  consentDeclineText:{ color: '#94A3B8', fontSize: 13, fontWeight: '600' },
});
