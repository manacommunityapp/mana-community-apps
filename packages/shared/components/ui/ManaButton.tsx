import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, LAYOUT, RADIUS } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export type ManaButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'success';

export interface ManaButtonProps {
  label: string;
  onPress: () => void;
  variant?: ManaButtonVariant;
  icon?: IoniconsName;
  accentColor?: string;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function ManaButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  accentColor,
  disabled = false,
  loading = false,
  fullWidth = false,
  accessibilityLabel,
  style,
}: ManaButtonProps) {
  const { palette } = useAppTheme();

  const colors = {
    primary: {
      bg: accentColor ?? palette.primary,
      fg: palette.onPrimary,
      border: 'transparent',
    },
    secondary: {
      bg: palette.surfaceSubtle,
      fg: palette.text,
      border: palette.border,
    },
    tertiary: {
      bg: 'transparent',
      fg: accentColor ?? palette.link,
      border: 'transparent',
    },
    destructive: {
      bg: palette.danger,
      fg: palette.onError,
      border: 'transparent',
    },
    success: {
      bg: palette.success,
      fg: palette.onSuccess,
      border: 'transparent',
    },
  }[variant];

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      activeOpacity={0.82}
      style={[
        s.btn,
        variant === 'tertiary' ? s.btnCompact : s.btnStandard,
        fullWidth && s.fullWidth,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: colors.border === 'transparent' ? 0 : 1,
        },
        isDisabled && s.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={colors.fg} /> : null}
          <Text style={[s.label, { color: colors.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
  },
  btnStandard: {
    minHeight: LAYOUT.primaryTouchTarget,
    paddingVertical: 10,
  },
  btnCompact: {
    minHeight: LAYOUT.minTouchTarget,
    paddingVertical: 8,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.48,
  },
  label: {
    ...DESIGN_TYPOGRAPHY.labelLg,
    fontVariant: ['tabular-nums'],
  },
});

export default ManaButton;
