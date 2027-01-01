import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export type ManaBadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'numeric' | 'dot';

export interface ManaBadgeProps {
  variant?: ManaBadgeVariant;
  label?: string;
  count?: number;
  icon?: IoniconsName;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_ICONS: Partial<Record<ManaBadgeVariant, IoniconsName>> = {
  success: 'checkmark-circle',
  warning: 'time',
  error: 'alert-circle',
  info: 'information-circle',
};

export function ManaBadge({ variant = 'info', label, count, icon, style }: ManaBadgeProps) {
  const { palette } = useAppTheme();

  if (variant === 'dot') {
    return (
      <View
        accessibilityRole="text"
        accessibilityLabel={label ?? 'New activity'}
        style={[s.dot, { backgroundColor: palette.primary }, style]}
      />
    );
  }

  if (variant === 'numeric') {
    const num = count ?? 0;
    const text = num > 99 ? '99+' : String(num);
    return (
      <View
        accessibilityRole="text"
        accessibilityLabel={label ?? `${text} notifications`}
        style={[s.numeric, { backgroundColor: palette.danger }, style]}
      >
        <Text style={[s.numericText, { color: palette.onError }]}>{text}</Text>
      </View>
    );
  }

  const colors = {
    success: { bg: palette.successLight, fg: palette.onSuccessContainer },
    warning: { bg: palette.warningLight, fg: palette.onWarningContainer },
    error:   { bg: palette.dangerLight,  fg: palette.onErrorContainer },
    info:    { bg: palette.infoLight,    fg: palette.onInfoContainer },
    neutral: { bg: palette.surfaceMuted, fg: palette.textSecondary },
  }[variant];

  const iconName = icon ?? DEFAULT_ICONS[variant];

  return (
    <View style={[s.pill, { backgroundColor: colors.bg }, style]} accessibilityRole="text">
      {iconName ? <Ionicons name={iconName} size={13} color={colors.fg} /> : null}
      {label ? <Text style={[s.pillText, { color: colors.fg }]} numberOfLines={1}>{label}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  dot: {
    width: 10,
    height: 10,
    borderRadius: RADIUS.full,
  },
  numeric: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numericText: {
    ...DESIGN_TYPOGRAPHY.labelSm,
    fontVariant: ['tabular-nums'],
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  pillText: {
    ...DESIGN_TYPOGRAPHY.labelSm,
    fontVariant: ['tabular-nums'],
  },
});

export default ManaBadge;
