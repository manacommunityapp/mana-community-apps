import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { ManaButton } from './ManaButton';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export type ManaStateKind = 'empty' | 'error' | 'offline';

export interface ManaStateCardProps {
  kind: ManaStateKind;
  title: string;
  message: string;
  icon?: IoniconsName;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ManaStateCard({
  kind,
  title,
  message,
  icon,
  actionLabel,
  onAction,
  style,
}: ManaStateCardProps) {
  const { palette } = useAppTheme();

  const meta = {
    empty: {
      bg: palette.primaryLight,
      fg: palette.onPrimaryContainer,
      defaultIcon: 'calendar-clear-outline' as IoniconsName,
      btnVariant: 'secondary' as const,
    },
    error: {
      bg: palette.dangerLight,
      fg: palette.onErrorContainer,
      defaultIcon: 'alert-circle-outline' as IoniconsName,
      btnVariant: 'primary' as const,
    },
    offline: {
      bg: palette.warningLight,
      fg: palette.onWarningContainer,
      defaultIcon: 'cloud-offline-outline' as IoniconsName,
      btnVariant: 'primary' as const,
    },
  }[kind];

  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      style={[
        s.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
        style,
      ]}
    >
      <View style={[s.iconCircle, { backgroundColor: meta.bg }]}>
        <Ionicons name={icon ?? meta.defaultIcon} size={24} color={meta.fg} />
      </View>
      <Text style={[s.title, { color: palette.text }]}>{title}</Text>
      <Text style={[s.message, { color: palette.textMuted }]}>{message}</Text>
      {actionLabel && onAction ? (
        <ManaButton
          label={actionLabel}
          onPress={onAction}
          variant={meta.btnVariant}
          icon={kind === 'error' || kind === 'offline' ? 'refresh' : undefined}
        />
      ) : null}
    </View>
  );
}

export function ManaSkeletonCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const { palette } = useAppTheme();
  return (
    <View
      accessibilityLabel="Loading content"
      style={[
        s.skeletonCard,
        { backgroundColor: palette.surface, borderColor: palette.border },
        style,
      ]}
    >
      <View style={s.skeletonRow}>
        <View style={[s.bar, { width: 140, height: 14, backgroundColor: palette.surfaceMuted }]} />
        <View style={[s.pill, { width: 64, height: 20, backgroundColor: palette.surfaceMuted }]} />
      </View>
      <View style={[s.bar, { width: '100%', height: 12, backgroundColor: palette.surfaceSubtle }]} />
      <View style={[s.bar, { width: '68%', height: 12, backgroundColor: palette.surfaceSubtle }]} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...DESIGN_TYPOGRAPHY.titleLg,
    textAlign: 'center',
  },
  message: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    textAlign: 'center',
    maxWidth: 290,
  },
  skeletonCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bar: {
    borderRadius: RADIUS.xs,
  },
  pill: {
    borderRadius: RADIUS.full,
  },
});

export default ManaStateCard;
