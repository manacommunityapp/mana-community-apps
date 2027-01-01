import React from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { RADIUS } from '@/constants/config';

export interface ManaCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'default' | 'subtle' | 'accent';
  accentBorderColor?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function ManaCard({
  children,
  onPress,
  variant = 'default',
  accentBorderColor,
  accessibilityLabel,
  style,
}: ManaCardProps) {
  const { palette } = useAppTheme();

  const bg = variant === 'subtle' ? palette.surfaceSubtle : palette.surface;
  const borderColor =
    variant === 'accent'
      ? (accentBorderColor ?? palette.primary)
      : palette.border;
  const borderWidth = variant === 'accent' ? 1.5 : 1;

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        activeOpacity={0.82}
        onPress={onPress}
        style={[s.card, { backgroundColor: bg, borderColor, borderWidth }, style]}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[s.card, { backgroundColor: bg, borderColor, borderWidth }, style]}>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    padding: 16,
  },
});

export default ManaCard;
