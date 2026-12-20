import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';

export interface QrCodeDisplayProps {
  /** String payload encoded into the QR matrix. */
  value?: string | null;
  /** Rendered width and height in pixels. */
  size?: number;
  /** Foreground module color. */
  color?: string;
  /** Background color behind the QR modules and quiet zone. */
  backgroundColor?: string;
  /** Margin around the QR matrix in pixels. */
  quietZone?: number;
  /** Error correction level. */
  ecl?: 'L' | 'M' | 'Q' | 'H';
  /** Optional accessibility/test ID. */
  testID?: string;
}

/**
 * Renders a scannable local SVG QR code for valid non-empty payloads,
 * falling back to a safe icon frame when no token is available or encoding fails.
 */
export default function QrCodeDisplay({
  value,
  size = 160,
  color = '#111827',
  backgroundColor = '#FFFFFF',
  quietZone = 8,
  ecl = 'M',
  testID,
}: QrCodeDisplayProps) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [trimmed]);

  if (!trimmed || hasError) {
    return (
      <View
        testID={testID}
        style={[styles.fallback, { width: size, height: size, backgroundColor }]}
      >
        <Ionicons
          name="qr-code-outline"
          size={Math.max(24, Math.round(size * 0.65))}
          color={color}
        />
      </View>
    );
  }

  return (
    <View
      testID={testID}
      style={[styles.container, { width: size, height: size, backgroundColor }]}
    >
      <QRCode
        value={trimmed}
        size={Math.max(16, size - quietZone * 2)}
        color={color}
        backgroundColor={backgroundColor}
        quietZone={quietZone}
        ecl={ecl}
        onError={() => setHasError(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
