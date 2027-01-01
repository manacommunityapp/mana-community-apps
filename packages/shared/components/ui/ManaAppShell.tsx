import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, LAYOUT, RADIUS } from '@/constants/config';
import { ManaBadge, type ManaBadgeVariant } from './ManaBadge';

type IoniconsName = keyof typeof Ionicons.glyphMap;

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  const isTablet = width >= LAYOUT.tabletBreakpoint;
  const gutter = isTablet ? LAYOUT.gutterTablet : LAYOUT.gutterPhone;
  return { width, isTablet, gutter };
}

export interface ManaTopBarProps {
  title: string;
  subtitle?: string;
  icon?: IoniconsName;
  accentColor?: string;
  onBack?: () => void;
  statusBadge?: { label: string; variant: ManaBadgeVariant; icon?: IoniconsName };
  unreadCount?: number;
  onNotificationsPress?: () => void;
  onSettingsPress?: () => void;
  onSosPress?: () => void;
  rightSlot?: React.ReactNode;
}

export function ManaTopBar({
  title,
  subtitle,
  icon,
  accentColor,
  onBack,
  statusBadge,
  unreadCount,
  onNotificationsPress,
  onSettingsPress,
  onSosPress,
  rightSlot,
}: ManaTopBarProps) {
  const { palette, appAccent } = useAppTheme();
  const { gutter } = useResponsiveLayout();
  const badgeColor = accentColor ?? appAccent.accent;
  const badgeIcon = icon ?? (appAccent.icon as IoniconsName);

  return (
    <View
      style={[
        s.topBar,
        {
          backgroundColor: palette.appBg,
          borderBottomColor: palette.border,
          paddingHorizontal: gutter,
        },
      ]}
    >
      <View style={s.topLeft}>
        {onBack ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={[
              s.roundBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Ionicons name="arrow-back" size={20} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={[s.appMark, { backgroundColor: badgeColor }]}>
            <Ionicons name={badgeIcon} size={20} color="#FFFFFF" />
          </View>
        )}
        <View style={s.titleWrap}>
          <Text style={[s.title, { color: palette.text }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[s.subtitle, { color: palette.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={s.topRight}>
        {statusBadge ? (
          <ManaBadge
            variant={statusBadge.variant}
            label={statusBadge.label}
            icon={statusBadge.icon}
          />
        ) : null}
        {onSosPress ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Emergency SOS"
            onPress={onSosPress}
            style={[s.sosPill, { backgroundColor: palette.danger }]}
          >
            <Ionicons name="alert-circle" size={16} color={palette.onError} />
            <Text style={[s.sosText, { color: palette.onError }]}>SOS</Text>
          </TouchableOpacity>
        ) : null}
        {onNotificationsPress ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount && unreadCount > 0
                ? `Open notifications, ${unreadCount} unread`
                : 'Open notifications'
            }
            onPress={onNotificationsPress}
            style={[
              s.roundBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Ionicons name="notifications-outline" size={20} color={palette.text} />
            {unreadCount != null && unreadCount > 0 ? (
              <View style={s.notifBadge}>
                <ManaBadge variant="numeric" count={unreadCount} />
              </View>
            ) : null}
          </TouchableOpacity>
        ) : null}
        {onSettingsPress ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            onPress={onSettingsPress}
            style={[
              s.roundBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Ionicons name="settings-outline" size={20} color={palette.text} />
          </TouchableOpacity>
        ) : null}
        {rightSlot}
      </View>
    </View>
  );
}

export interface ManaMetricTileProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function ManaMetricTile({
  label,
  value,
  hint,
  tone = 'default',
  onPress,
  style,
}: ManaMetricTileProps) {
  const { palette } = useAppTheme();
  const valueColor = {
    default: palette.text,
    primary: palette.primary,
    success: palette.success,
    warning: palette.warning,
    danger: palette.danger,
  }[tone];

  const inner = (
    <View
      style={[
        s.metricTile,
        { backgroundColor: palette.surface, borderColor: palette.border },
        style,
      ]}
    >
      <Text style={[s.metricLabel, { color: palette.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[s.metricValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      {hint ? (
        <Text style={[s.metricHint, { color: palette.textSecondary }]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity accessibilityRole="button" onPress={onPress} activeOpacity={0.82} style={s.flex1}>
        {inner}
      </TouchableOpacity>
    );
  }
  return <View style={s.flex1}>{inner}</View>;
}

export interface ManaTabletSplitProps {
  primary: React.ReactNode;
  secondary: React.ReactNode;
  gap?: number;
}

/**
 * Responsive 7/5 two-column split on tablets (>= 768px) and vertical stack on phones.
 */
export function ManaTabletSplit({ primary, secondary, gap = 16 }: ManaTabletSplitProps) {
  const { isTablet } = useResponsiveLayout();
  if (!isTablet) {
    return (
      <View style={{ gap }}>
        {primary}
        {secondary}
      </View>
    );
  }
  return (
    <View style={[s.splitRow, { gap }]}>
      <View style={s.splitPrimary}>{primary}</View>
      <View style={s.splitSecondary}>{secondary}</View>
    </View>
  );
}

export function ManaAppScreen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useAppTheme();
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: palette.appBg }, style]} edges={['top']}>
      {children}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  appMark: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...DESIGN_TYPOGRAPHY.titleLg,
  },
  subtitle: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    marginTop: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roundBtn: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
  },
  sosPill: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: 12,
    borderRadius: RADIUS.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sosText: {
    ...DESIGN_TYPOGRAPHY.labelMd,
  },
  metricTile: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  metricLabel: {
    ...DESIGN_TYPOGRAPHY.labelSm,
  },
  metricValue: {
    ...DESIGN_TYPOGRAPHY.headlineLg,
    fontVariant: ['tabular-nums'],
  },
  metricHint: {
    ...DESIGN_TYPOGRAPHY.bodySm,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  splitPrimary: {
    flex: 7,
    gap: 12,
  },
  splitSecondary: {
    flex: 5,
    gap: 12,
  },
});
