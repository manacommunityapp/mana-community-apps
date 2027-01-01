import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';

export interface ManaTabOption<T extends string = string> {
  key: T;
  label: string;
  count?: number;
}

export interface ManaTabsProps<T extends string = string> {
  options: ManaTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function ManaTabs<T extends string = string>({
  options,
  value,
  onChange,
  scrollable = false,
  accentColor,
  style,
}: ManaTabsProps<T>) {
  const { palette } = useAppTheme();

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[s.chipRow, style]}
        accessibilityRole="tablist"
      >
        {options.map((opt) => {
          const active = opt.key === value;
          return (
            <TouchableOpacity
              key={opt.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(opt.key)}
              style={[
                s.chip,
                {
                  backgroundColor: active ? (accentColor ?? palette.primary) : palette.surface,
                  borderColor: active ? (accentColor ?? palette.primary) : palette.border,
                },
              ]}
            >
              <Text
                style={[
                  s.chipText,
                  { color: active ? palette.onPrimary : palette.textSecondary },
                ]}
              >
                {opt.label}{opt.count != null ? ` (${opt.count})` : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      style={[
        s.segmented,
        { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.key)}
            style={[
              s.segTab,
              active && {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text
              style={[
                s.segText,
                { color: active ? (accentColor ?? palette.primary) : palette.textSecondary },
              ]}
              numberOfLines={1}
            >
              {opt.label}{opt.count != null ? ` (${opt.count})` : ''}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 4,
  },
  segTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  segText: {
    ...DESIGN_TYPOGRAPHY.labelMd,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    ...DESIGN_TYPOGRAPHY.labelMd,
    fontVariant: ['tabular-nums'],
  },
});

export default ManaTabs;
