import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '@/constants/config';
import type { ScannerInputMode } from '@/types/shipment';

export interface DualModeScannerProps {
  /** Active step label, e.g. "Step 1 of 2 · Scan AWB / Shipment ID". */
  stepLabel: string;
  /** Helpful prompt describing what to scan next. */
  prompt: string;
  /** Accent color matching the role (Partner violet, Field sky, Gate cyan). */
  accentColor?: string;
  /** Called whenever a barcode/QR or manual/keyboard-wedge entry is submitted. */
  onCodeScanned: (code: string, mode: ScannerInputMode, overrideReason?: string) => void | Promise<void>;
  /** Last scan status banner shown below the scanner frame. */
  feedback?: { ok: boolean; title: string; detail?: string } | null;
  /** Require an audit reason before submitting a manual override code. */
  requireAuditReasonOnManual?: boolean;
  /** Disable camera mounting when screen is unfocused or modal is closed. */
  active?: boolean;
  /** Optional busy spinner while validating against server. */
  busy?: boolean;
  /** Placeholder for keyboard-wedge / manual input. */
  placeholder?: string;
}

const DEBOUNCE_MS = 1400;

export function DualModeScanner({
  stepLabel,
  prompt,
  accentColor = COLORS.primary,
  onCodeScanned,
  feedback,
  requireAuditReasonOnManual = false,
  active = true,
  busy = false,
  placeholder = 'Scan or enter code (AWB / QR / MN-SHP-...)',
}: DualModeScannerProps) {
  const [mode, setMode] = useState<'CAMERA' | 'HARDWARE_WEDGE' | 'MANUAL'>('CAMERA');
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [wedgeValue, setWedgeValue] = useState('');
  const [manualValue, setManualValue] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [wedgeFocused, setWedgeFocused] = useState(false);
  const [localError, setLocalError] = useState('');

  const lastScanRef = useRef<{ code: string; at: number } | null>(null);
  const wedgeInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
      if (state !== 'active') setTorchOn(false);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (mode === 'HARDWARE_WEDGE' && active) {
      const id = setTimeout(() => wedgeInputRef.current?.focus(), 120);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [mode, active, stepLabel]);

  const dispatchScan = useCallback(
    async (raw: string, inputMode: ScannerInputMode, reason?: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setLocalError('Enter or scan a non-empty code first.');
        return;
      }
      if (inputMode === 'MANUAL_OVERRIDE' && requireAuditReasonOnManual && !reason?.trim()) {
        setLocalError('Provide an override reason for manual code entry.');
        return;
      }
      setLocalError('');
      Vibration.vibrate(40);
      await onCodeScanned(trimmed, inputMode, reason?.trim() || undefined);
    },
    [onCodeScanned, requireAuditReasonOnManual],
  );

  const handleCameraBarcode = useCallback(
    (result: BarcodeScanningResult) => {
      if (!active || busy) return;
      const code = String(result.data ?? '').trim();
      if (!code) return;
      const now = Date.now();
      if (
        lastScanRef.current &&
        lastScanRef.current.code === code &&
        now - lastScanRef.current.at < DEBOUNCE_MS
      ) {
        return;
      }
      lastScanRef.current = { code, at: now };
      void dispatchScan(code, 'CAMERA');
    },
    [active, busy, dispatchScan],
  );

  const handleWedgeChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]+/g, '').trim();
      setWedgeValue('');
      if (clean) void dispatchScan(clean, 'KEYBOARD_WEDGE');
      return;
    }
    setWedgeValue(text);
  };

  const handleWedgeSubmit = () => {
    const clean = wedgeValue.trim();
    setWedgeValue('');
    if (clean) void dispatchScan(clean, 'KEYBOARD_WEDGE');
  };

  const handleManualSubmit = () => {
    const clean = manualValue.trim();
    void dispatchScan(clean, 'MANUAL_OVERRIDE', overrideReason).then(() => {
      setManualValue('');
      setOverrideReason('');
    });
  };

  const cameraReady = active && appActive && mode === 'CAMERA' && Boolean(permission?.granted);

  return (
    <View style={s.wrap}>
      <View style={s.stepBar}>
        <View style={[s.stepPill, { backgroundColor: `${accentColor}1A` }]}>
          <Ionicons name="scan-outline" size={14} color={accentColor} />
          <Text style={[s.stepPillText, { color: accentColor }]}>{stepLabel}</Text>
        </View>
        {busy && <ActivityIndicator size="small" color={accentColor} />}
      </View>
      <Text style={s.prompt}>{prompt}</Text>

      {/* Mode Switcher */}
      <View style={s.modeRow}>
        {(
          [
            { key: 'CAMERA', label: 'Camera', icon: 'camera-outline' },
            { key: 'HARDWARE_WEDGE', label: '2D Scanner', icon: 'barcode-outline' },
            { key: 'MANUAL', label: 'Manual', icon: 'keypad-outline' },
          ] as const
        ).map((tab) => {
          const selected = mode === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              accessibilityRole="button"
              style={[
                s.modeBtn,
                selected && { backgroundColor: `${accentColor}18`, borderColor: accentColor },
              ]}
              onPress={() => {
                setLocalError('');
                setMode(tab.key);
              }}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={selected ? accentColor : COLORS.textMuted}
              />
              <Text style={[s.modeLabel, selected && { color: accentColor }]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Active Mode Surface */}
      {mode === 'CAMERA' && (
        <View style={s.cameraCard}>
          {!permission ? (
            <View style={s.permBox}>
              <ActivityIndicator size="small" color={accentColor} />
              <Text style={s.permText}>Checking camera permission…</Text>
            </View>
          ) : !permission.granted ? (
            <View style={s.permBox}>
              <Ionicons name="videocam-off-outline" size={32} color={COLORS.warning} />
              <Text style={s.permTitle}>Camera access is off</Text>
              <Text style={s.permText}>
                Allow camera access to scan AWB barcodes and package QR labels, or switch to 2D Scanner / Manual entry.
              </Text>
              <View style={s.permActions}>
                <TouchableOpacity
                  style={[s.primaryBtn, { backgroundColor: accentColor }]}
                  onPress={() => void requestPermission()}
                >
                  <Text style={s.primaryBtnText}>Enable Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.secondaryBtn} onPress={() => setMode('MANUAL')}>
                  <Text style={s.secondaryBtnText}>Use Manual Entry</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : cameraReady ? (
            <View style={s.cameraViewport}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torchOn}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'datamatrix', 'pdf417'],
                }}
                onBarcodeScanned={handleCameraBarcode}
              />
              <View style={s.reticleOverlay}>
                <View style={[s.reticleBox, { borderColor: accentColor }]} />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Toggle flashlight"
                  style={s.torchBtn}
                  onPress={() => setTorchOn((v) => !v)}
                >
                  <Ionicons name={torchOn ? 'flash' : 'flash-outline'} size={18} color="#FFFFFF" />
                  <Text style={s.torchText}>{torchOn ? 'Torch On' : 'Torch'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={s.permBox}>
              <Ionicons name="pause-circle-outline" size={28} color={COLORS.textMuted} />
              <Text style={s.permText}>Camera paused while inactive.</Text>
            </View>
          )}
        </View>
      )}

      {mode === 'HARDWARE_WEDGE' && (
        <View
          style={[
            s.wedgeBox,
            { borderColor: wedgeFocused ? accentColor : COLORS.border },
          ]}
        >
          <View style={s.wedgeHeader}>
            <Ionicons
              name={wedgeFocused ? 'radio-button-on' : 'radio-button-off'}
              size={16}
              color={wedgeFocused ? '#006247' : COLORS.warning}
            />
            <Text style={s.wedgeStatus}>
              {wedgeFocused
                ? 'USB / Bluetooth 2D Scanner Ready — trigger scan now'
                : 'Tap the box below to focus keyboard-wedge scanner'}
            </Text>
          </View>
          <TextInput
            ref={wedgeInputRef}
            style={[s.wedgeInput, { borderColor: wedgeFocused ? accentColor : COLORS.border }]}
            value={wedgeValue}
            onChangeText={handleWedgeChange}
            onSubmitEditing={handleWedgeSubmit}
            onFocus={() => setWedgeFocused(true)}
            onBlur={() => setWedgeFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            showSoftInputOnFocus={false}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={s.refocusBtn}
            onPress={() => wedgeInputRef.current?.focus()}
          >
            <Ionicons name="locate-outline" size={15} color={accentColor} />
            <Text style={[s.refocusText, { color: accentColor }]}>Keep Scanner Field Focused</Text>
          </TouchableOpacity>
        </View>
      )}

      {mode === 'MANUAL' && (
        <View style={s.manualBox}>
          <Text style={s.fieldLabel}>Barcode / QR / Shipment ID</Text>
          <TextInput
            style={s.manualInput}
            value={manualValue}
            onChangeText={setManualValue}
            placeholder={placeholder}
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          {requireAuditReasonOnManual && (
            <>
              <Text style={s.fieldLabel}>Audit Override Reason (Required)</Text>
              <TextInput
                style={s.manualInput}
                value={overrideReason}
                onChangeText={setOverrideReason}
                placeholder="e.g. Smudged thermal label / torn QR corner"
                placeholderTextColor={COLORS.textMuted}
              />
            </>
          )}
          <TouchableOpacity
            accessibilityRole="button"
            style={[s.primaryBtn, { backgroundColor: accentColor }]}
            onPress={handleManualSubmit}
            disabled={busy}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
            <Text style={s.primaryBtnText}>Verify Code</Text>
          </TouchableOpacity>
        </View>
      )}

      {!!localError && (
        <View style={[s.feedbackCard, s.feedbackErr]}>
          <Ionicons name="alert-circle" size={18} color={COLORS.error} />
          <Text style={[s.feedbackTitle, { color: COLORS.error }]}>{localError}</Text>
        </View>
      )}

      {feedback && (
        <View style={[s.feedbackCard, feedback.ok ? s.feedbackOk : s.feedbackErr]}>
          <Ionicons
            name={feedback.ok ? 'checkmark-circle' : 'alert-circle'}
            size={20}
            color={feedback.ok ? '#006247' : COLORS.error}
          />
          <View style={{ flex: 1 }}>
            <Text style={[s.feedbackTitle, { color: feedback.ok ? '#006247' : COLORS.error }]}>
              {feedback.title}
            </Text>
            {!!feedback.detail && <Text style={s.feedbackDetail}>{feedback.detail}</Text>}
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  stepBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  stepPillText: { fontSize: 12, fontFamily: FONTS.bold },
  prompt: { fontSize: 13, fontFamily: FONTS.regular, color: COLORS.textSecondary },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeLabel: { fontSize: 12, fontFamily: FONTS.semiBold, color: COLORS.textMuted },
  cameraCard: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#0B0F2E',
  },
  cameraViewport: { height: 220, position: 'relative' },
  reticleOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 8, 26, 0.25)',
  },
  reticleBox: {
    width: 170,
    height: 170,
    borderWidth: 2,
    borderRadius: RADIUS.lg,
    backgroundColor: 'transparent',
  },
  torchBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(19, 27, 46, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  torchText: { color: '#FFFFFF', fontSize: 12, fontFamily: FONTS.semiBold },
  permBox: {
    minHeight: 190,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  permTitle: { fontSize: 15, fontFamily: FONTS.bold, color: COLORS.text },
  permText: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.textSecondary, textAlign: 'center' },
  permActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  wedgeBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  wedgeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wedgeStatus: { flex: 1, fontSize: 12, fontFamily: FONTS.semiBold, color: COLORS.text },
  wedgeInput: {
    height: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceAlt,
  },
  refocusBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  refocusText: { fontSize: 12, fontFamily: FONTS.semiBold },
  manualBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  fieldLabel: { fontSize: 12, fontFamily: FONTS.semiBold, color: COLORS.textSecondary },
  manualInput: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: FONTS.bold },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.text, fontSize: 13, fontFamily: FONTS.semiBold },
  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  feedbackOk: { backgroundColor: '#D1FAE5', borderColor: '#6EE7B7' },
  feedbackErr: { backgroundColor: '#FFDAD6', borderColor: '#F87171' },
  feedbackTitle: { fontSize: 13, fontFamily: FONTS.bold },
  feedbackDetail: { fontSize: 12, fontFamily: FONTS.regular, color: COLORS.text, marginTop: 2 },
});
