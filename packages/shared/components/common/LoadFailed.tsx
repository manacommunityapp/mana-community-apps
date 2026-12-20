import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS } from '@/constants/config';
import { t } from '@/utils/i18n';

/** Shown instead of an empty state when a list could not be fetched: "nothing there" and "could not check" are different. */
export function LoadFailed({ onRetry, message }: { onRetry: () => void; message?: string }) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>{message ?? t('common.loadFailed')}</Text>
      <TouchableOpacity style={styles.button} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.buttonText}>{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 10, padding: 24 },
  text: { fontSize: 14, textAlign: 'center', color: COLORS.error, fontWeight: '600' },
  button: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
