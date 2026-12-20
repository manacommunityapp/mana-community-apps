/**
 * Accessibility, Guard-Tablet Sunlight High-Contrast Mode, 200% Font Scaling,
 * and Android 14/15/16 + iOS Permission Revocation Recovery Utilities.
 */

export const MIN_TOUCH_TARGET_DP = 48;
export const MAX_SUPPORTED_FONT_SCALE = 2.0; // 200% system font scale

export interface ContrastPalette {
  background: string;
  surface: string;
  textPrimary: string;
  accent: string;
  danger: string;
}

/** High-contrast palette engineered for outdoor guard tablets in bright sunlight (WCAG AAA >= 7:1). */
export const SUNLIGHT_HIGH_CONTRAST_PALETTE: ContrastPalette = {
  background: '#FFFFFF',
  surface: '#F8FAFC',
  textPrimary: '#000000', // 21:1 vs #FFFFFF
  accent: '#002B7A',      // > 11:1 vs #FFFFFF
  danger: '#7F0000',      // > 10:1 vs #FFFFFF
};

export function enforceMinTouchTarget(widthDp: number, heightDp: number): {
  minWidth: number;
  minHeight: number;
  meets48dp: boolean;
} {
  return {
    minWidth: Math.max(widthDp, MIN_TOUCH_TARGET_DP),
    minHeight: Math.max(heightDp, MIN_TOUCH_TARGET_DP),
    meets48dp: widthDp >= MIN_TOUCH_TARGET_DP && heightDp >= MIN_TOUCH_TARGET_DP,
  };
}

/** Computes accessible container height & lineHeight when system fontScale reaches 200%. */
export function computeScaledTextMetrics(baseFontSize: number, systemFontScale: number): {
  effectiveScale: number;
  renderedFontSize: number;
  recommendedLineHeight: number;
  minButtonHeightDp: number;
} {
  const effectiveScale = Math.min(Math.max(systemFontScale, 1.0), MAX_SUPPORTED_FONT_SCALE);
  const renderedFontSize = Math.round(baseFontSize * effectiveScale);
  const recommendedLineHeight = Math.ceil(renderedFontSize * 1.35);
  // Ensure buttons expand gracefully past 48dp at 200% font scale so text never clips
  const minButtonHeightDp = Math.max(MIN_TOUCH_TARGET_DP, recommendedLineHeight + 20);
  return { effectiveScale, renderedFontSize, recommendedLineHeight, minButtonHeightDp };
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

// ── Android 14/15/16 & iOS Permission Revocation Matrix ──────────────────────

export type SpecialPermissionKey =
  | 'EXACT_ALARMS'
  | 'OVERLAY_DRAW_OVER_APPS'
  | 'NEARBY_DEVICES_BLUETOOTH'
  | 'PUSH_NOTIFICATIONS';

export type OsPlatform = 'ANDROID_14' | 'ANDROID_15' | 'ANDROID_16' | 'IOS';

export interface PermissionStateInput {
  platform: OsPlatform;
  granted: Record<SpecialPermissionKey, boolean>;
}

export interface PermissionRecoveryAction {
  permission: SpecialPermissionKey;
  settingsIntent: string;
  userPromptTitle: string;
  userPromptBody: string;
  degradedFallbackMode: string;
}

const RECOVERY_CATALOG: Record<SpecialPermissionKey, Omit<PermissionRecoveryAction, 'permission'>> = {
  EXACT_ALARMS: {
    settingsIntent: 'android.settings.REQUEST_SCHEDULE_EXACT_ALARM',
    userPromptTitle: 'Allow Alarms & Reminders for Gate Calls',
    userPromptBody: 'Required on Android 14+ so visitor alarms and curfew reminders fire on time even in Doze.',
    degradedFallbackMode: 'FCM_HIGH_PRIORITY_PUSH_WITH_PSTN_IVR',
  },
  OVERLAY_DRAW_OVER_APPS: {
    settingsIntent: 'android.settings.action.MANAGE_OVERLAY_PERMISSION',
    userPromptTitle: 'Enable Full-Screen Gate Call Overlay',
    userPromptBody: 'Allows e-Intercom visitor call cards to appear over the lock screen without missing delivery entries.',
    degradedFallbackMode: 'HEADS_UP_NOTIFICATION_AND_VOIP_RINGTONE',
  },
  NEARBY_DEVICES_BLUETOOTH: {
    settingsIntent: 'android.settings.APPLICATION_DETAILS_SETTINGS',
    userPromptTitle: 'Enable Nearby Devices for Smart Locks',
    userPromptBody: 'Needed to unlock Bluetooth smart door locks and turnstiles offline.',
    degradedFallbackMode: 'OFFLINE_TOTP_KEYPAD_PIN_FALLBACK',
  },
  PUSH_NOTIFICATIONS: {
    settingsIntent: 'app-settings:notifications',
    userPromptTitle: 'Turn On Gate & Emergency Alerts',
    userPromptBody: 'Essential for instant visitor approvals, child exit guardrails, and tower SOS broadcasts.',
    degradedFallbackMode: 'WHATSAPP_AND_AUTOMATED_IVR_FALLBACK',
  },
};

export function evaluateOsPermissionMatrix(input: PermissionStateInput): {
  allGranted: boolean;
  recoveries: PermissionRecoveryAction[];
} {
  const keys: SpecialPermissionKey[] =
    input.platform === 'IOS'
      ? ['NEARBY_DEVICES_BLUETOOTH', 'PUSH_NOTIFICATIONS']
      : ['EXACT_ALARMS', 'OVERLAY_DRAW_OVER_APPS', 'NEARBY_DEVICES_BLUETOOTH', 'PUSH_NOTIFICATIONS'];

  const recoveries: PermissionRecoveryAction[] = [];
  for (const key of keys) {
    if (!input.granted[key]) {
      recoveries.push({ permission: key, ...RECOVERY_CATALOG[key] });
    }
  }
  return {
    allGranted: recoveries.length === 0,
    recoveries,
  };
}
