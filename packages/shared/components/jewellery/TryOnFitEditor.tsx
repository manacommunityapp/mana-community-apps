import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, PanResponder, StyleSheet, Text, TouchableOpacity, View,
  type GestureResponderEvent, type LayoutChangeEvent, type PanResponderGestureState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { COLORS, RADIUS } from '@/constants/config';
import { dragFit, nudgeFit, pinchFit, startingFit, type Fit, type Point } from '@/utils/tryOnFit';

/** The piece's base width, as a share of the photo's width, before the user scales it. */
const BASE_SIZE = 0.35;

type GestureStart =
  | { mode: 'drag'; fit: Fit; dx: number; dy: number }
  | { mode: 'pinch'; fit: Fit; touches: [Point, Point] };

const touchPoints = (e: GestureResponderEvent): [Point, Point] | null => {
  const t = e.nativeEvent.touches;
  return t.length >= 2
    ? [{ x: t[0].pageX, y: t[0].pageY }, { x: t[1].pageX, y: t[1].pageY }]
    : null;
};

/**
 * Drag-and-fit try-on: the user's photo with the jewellery on top. One finger moves it,
 * two fingers resize and turn it, and the buttons do the same in steps. Nothing leaves
 * the phone unless the user shares the picture.
 */
export default function TryOnFitEditor({
  photoUri, overlayUri, hasTryOnImage, category, productName, priceLabel,
  onRetake, onSaveLook, savingLook, onBookVisit,
}: {
  photoUri: string;
  overlayUri: string;
  /** False when only the catalogue photo (with its background) is available. */
  hasTryOnImage: boolean;
  category?: string;
  productName: string;
  priceLabel: string;
  onRetake: () => void;
  onSaveLook: () => void;
  savingLook: boolean;
  onBookVisit: () => void;
}) {
  const stageRef = useRef<React.ElementRef<typeof View>>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [fit, setFitState] = useState<Fit>({ x: 0, y: 0, scale: 1, rotation: 0 });
  const [sharing, setSharing] = useState(false);
  const fitRef = useRef(fit);
  const start = useRef<GestureStart | null>(null);

  const setFit = useCallback((next: Fit) => {
    fitRef.current = next;
    setFitState(next);
  }, []);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size) setFit(startingFit(category, height));
    setSize({ width, height });
  };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { start.current = null; },
    onPanResponderMove: (e: GestureResponderEvent, g: PanResponderGestureState) => {
      const pair = touchPoints(e);
      const current = start.current;
      if (pair) {
        // A second finger came down: restart from where the piece is now.
        if (!current || current.mode !== 'pinch') {
          start.current = { mode: 'pinch', fit: fitRef.current, touches: pair };
          return;
        }
        setFit(pinchFit(current.fit, current.touches, pair));
      } else {
        if (!current || current.mode !== 'drag') {
          start.current = { mode: 'drag', fit: fitRef.current, dx: g.dx, dy: g.dy };
          return;
        }
        setFit(dragFit(current.fit, g.dx - current.dx, g.dy - current.dy));
      }
    },
    onPanResponderRelease: () => { start.current = null; },
    onPanResponderTerminate: () => { start.current = null; },
  }), [setFit]);

  const share = async () => {
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing unavailable', 'This phone cannot share pictures from the app.');
        return;
      }
      if (!stageRef.current) return;
      const uri = await captureRef(stageRef.current, { format: 'jpg', quality: 0.9, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: `My look: ${productName}` });
    } catch {
      Alert.alert('Not shared', 'Could not make the picture. Please try again.');
    } finally {
      setSharing(false);
    }
  };

  const base = size ? size.width * BASE_SIZE : 0;

  return (
    <View style={s.root}>
      <View ref={stageRef} collapsable={false} style={s.stage} onLayout={onLayout} {...responder.panHandlers}>
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        {size && (
          <Image
            accessibilityLabel={`${productName}, drag to place it`}
            source={{ uri: overlayUri }}
            resizeMode="contain"
            style={{
              position: 'absolute',
              width: base,
              height: base,
              left: size.width / 2 - base / 2,
              top: size.height / 2 - base / 2,
              transform: [
                { translateX: fit.x },
                { translateY: fit.y },
                { rotate: `${fit.rotation}deg` },
                { scale: fit.scale },
              ],
            }}
          />
        )}
        <View style={s.label} pointerEvents="none">
          <Text style={s.labelName} numberOfLines={1}>{productName}</Text>
          <Text style={s.labelPrice}>{priceLabel}</Text>
        </View>
      </View>

      <Text style={s.hint}>
        {hasTryOnImage
          ? 'Drag to place it. Use two fingers to resize and turn it.'
          : "This item has no try-on picture yet, so its photo background shows. Drag and resize it anyway, or ask the jeweller to add one."}
      </Text>

      <View style={s.tools}>
        <Tool icon="remove" label="Smaller" onPress={() => setFit(nudgeFit(fitRef.current, { scale: 1 / 1.1 }))} />
        <Tool icon="add" label="Bigger" onPress={() => setFit(nudgeFit(fitRef.current, { scale: 1.1 }))} />
        <Tool icon="arrow-undo" label="Turn left" onPress={() => setFit(nudgeFit(fitRef.current, { rotation: -5 }))} />
        <Tool icon="arrow-redo" label="Turn right" onPress={() => setFit(nudgeFit(fitRef.current, { rotation: 5 }))} />
        <Tool icon="locate-outline" label="Reset" onPress={() => size && setFit(startingFit(category, size.height))} />
      </View>

      <View style={s.actions}>
        <Action icon="refresh" text="Retake" onPress={onRetake} />
        <Action icon={sharing ? 'hourglass' : 'share-social-outline'} text="Share" onPress={() => void share()} disabled={sharing} />
        <Action icon={savingLook ? 'hourglass' : 'heart'} text="Save" onPress={onSaveLook} disabled={savingLook} />
        <Action icon="calendar-outline" text="Book visit" onPress={onBookVisit} primary />
      </View>
      {sharing && <ActivityIndicator color={COLORS.primary} />}
    </View>
  );
}

function Tool({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={s.tool} onPress={onPress}>
      <Ionicons name={icon} size={20} color={COLORS.primary} />
    </TouchableOpacity>
  );
}

function Action({ icon, text, onPress, disabled, primary }: {
  icon: keyof typeof Ionicons.glyphMap; text: string; onPress: () => void; disabled?: boolean; primary?: boolean;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[s.action, primary && s.actionPrimary, disabled && s.disabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={17} color={primary ? COLORS.white : COLORS.primary} />
      <Text style={[s.actionText, primary && s.actionTextPrimary]}>{text}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 12, gap: 10 },
  stage: { width: '100%', aspectRatio: 3 / 4, borderRadius: RADIUS.lg, overflow: 'hidden', backgroundColor: '#0F172A', alignSelf: 'center', maxHeight: '72%' },
  label: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  labelName: { color: '#FFFFFF', fontWeight: '700', flex: 1 },
  labelPrice: { color: '#FDE68A', fontWeight: '700' },
  hint: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' },
  tools: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  tool: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 48, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', gap: 2 },
  actionPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  actionText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  actionTextPrimary: { color: COLORS.white },
  disabled: { opacity: 0.5 },
});
