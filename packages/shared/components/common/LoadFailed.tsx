import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, LAYOUT, RADIUS } from '@/constants/config';
import { t } from '@/utils/i18n';

/** Shown instead of an empty state when a list could not be fetched: "nothing there" and "could not check" are different. */
export function LoadFailed({ onRetry, message }: { onRetry: () => void; message?: string }) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[s.box, { backgroundColor: palette.surface, borderColor: palette.border }]}
      accessibilityRole="alert"
    >
      <View style={[s.iconWrap, { backgroundColor: palette.dangerLight }]}>
        <Ionicons name="alert-circle-outline" size={24} color={palette.onErrorContainer} />
      </View>
      <Text style={[s.text, { color: palette.text }]}>{message ?? t('common.loadFailed')}</Text>
      <TouchableOpacity
        style={[s.button, { backgroundColor: palette.primary }]}
        onPress={onRetry}
        accessibilityRole="button"
      >
        <Ionicons name="refresh" size={16} color={palette.onPrimary} />
        <Text style={[s.buttonText, { color: palette.onPrimary }]}>{t('common.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: 10,
    padding: 20,
    margin: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...DESIGN_TYPOGRAPHY.bodyMd,
    textAlign: 'center',
  },
  button: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buttonText: {
    ...DESIGN_TYPOGRAPHY.labelLg,
  },
});
