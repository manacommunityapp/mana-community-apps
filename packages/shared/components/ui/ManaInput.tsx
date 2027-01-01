import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, LAYOUT, RADIUS } from '@/constants/config';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export interface ManaInputProps extends TextInputProps {
  label?: string;
  helperText?: string;
  errorText?: string;
  icon?: IoniconsName;
  containerStyle?: StyleProp<ViewStyle>;
}

export function ManaInput({
  label,
  helperText,
  errorText,
  icon,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: ManaInputProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);

  const hasError = Boolean(errorText);
  const borderColor = hasError
    ? palette.danger
    : focused
    ? palette.primary
    : palette.borderStrong;

  return (
    <View style={[s.wrap, containerStyle]}>
      {label ? (
        <Text style={[s.label, { color: palette.text }]}>{label}</Text>
      ) : null}
      <View
        style={[
          s.field,
          {
            backgroundColor: palette.surface,
            borderColor,
            borderWidth: hasError || focused ? 1.5 : 1,
          },
        ]}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={hasError ? palette.danger : focused ? palette.primary : palette.textMuted}
            style={s.icon}
          />
        ) : null}
        <TextInput
          placeholderTextColor={palette.textMuted}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[s.input, { color: palette.text }, style]}
          {...rest}
        />
      </View>
      {hasError ? (
        <View style={s.errorRow} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={14} color={palette.danger} />
          <Text style={[s.helper, { color: palette.danger }]}>{errorText}</Text>
        </View>
      ) : helperText ? (
        <Text style={[s.helper, { color: palette.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    ...DESIGN_TYPOGRAPHY.labelMd,
  },
  field: {
    minHeight: LAYOUT.primaryTouchTarget,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  icon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    ...DESIGN_TYPOGRAPHY.bodyMd,
    paddingVertical: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  helper: {
    ...DESIGN_TYPOGRAPHY.bodySm,
  },
});

export default ManaInput;
