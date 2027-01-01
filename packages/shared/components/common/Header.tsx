import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, LAYOUT, RADIUS } from '@/constants/config';

interface HeaderAction {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  badge?: number;
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: HeaderAction[];
  leftIcon?: keyof typeof Ionicons.glyphMap;
  onLeftPress?: () => void;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightPress?: () => void;
  branded?: boolean;
  showBack?: boolean;
  onBack?: () => void;
}

export function Header({
  title,
  subtitle,
  actions = [],
  leftIcon,
  onLeftPress,
  rightIcon,
  onRightPress,
  branded = false,
  showBack = false,
  onBack,
}: HeaderProps) {
  const { palette, appAccent } = useAppTheme();
  const effectiveLeftIcon = leftIcon || (showBack ? 'arrow-back' : undefined);
  const effectiveLeftPress = onLeftPress || onBack;

  return (
    <View style={[styles.header, { backgroundColor: palette.appBg, borderBottomColor: palette.border }]}>
      <View style={styles.left}>
        {effectiveLeftIcon && effectiveLeftPress && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={showBack ? 'Go back' : 'Menu'}
            onPress={effectiveLeftPress}
            hitSlop={6}
            style={[styles.leftBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Ionicons name={effectiveLeftIcon} size={20} color={palette.text} />
          </TouchableOpacity>
        )}
        <View style={styles.titleBlock}>
          {branded ? (
            <View style={styles.brandRow}>
              <View style={[styles.brandDot, { backgroundColor: appAccent.accent }]} />
              <Text style={[styles.brandTitle, { color: palette.primary }]} numberOfLines={1}>{title}</Text>
            </View>
          ) : (
            <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>{title}</Text>
          )}
          {subtitle ? <Text style={[styles.subtitle, { color: palette.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
      </View>

      {(actions.length > 0 || rightIcon) && (
        <View style={styles.actions}>
          {rightIcon && onRightPress && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onRightPress}
              hitSlop={6}
              style={[styles.actionBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <Ionicons name={rightIcon} size={20} color={palette.text} />
            </TouchableOpacity>
          )}
          {actions.map((action, i) => (
            <TouchableOpacity
              key={i}
              accessibilityRole="button"
              onPress={action.onPress}
              hitSlop={6}
              style={[styles.actionBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <Ionicons name={action.icon} size={20} color={palette.text} />
              {action.badge != null && action.badge > 0 && (
                <View style={[styles.badge, { backgroundColor: palette.danger, borderColor: palette.surface }]}>
                  <Text style={[styles.badgeText, { color: palette.onError }]}>
                    {action.badge > 99 ? '99+' : action.badge}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  leftBtn: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  brandTitle: {
    ...DESIGN_TYPOGRAPHY.headlineMd,
  },
  title: {
    ...DESIGN_TYPOGRAPHY.titleLg,
  },
  subtitle: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
