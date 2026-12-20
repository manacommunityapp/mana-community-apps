import {
  MIN_TOUCH_TARGET_DP,
  SUNLIGHT_HIGH_CONTRAST_PALETTE,
  computeScaledTextMetrics,
  contrastRatio,
  enforceMinTouchTarget,
  evaluateOsPermissionMatrix,
} from '@/utils/accessibilityAndPermissions';

describe('Accessibility, Sunlight High-Contrast & 200% Font Scaling', () => {
  it('enforces minimum 48dp touch targets for senior & guard tablet controls', () => {
    const undersized = enforceMinTouchTarget(32, 36);
    expect(undersized.meets48dp).toBe(false);
    expect(undersized.minWidth).toBe(MIN_TOUCH_TARGET_DP);
    expect(undersized.minHeight).toBe(MIN_TOUCH_TARGET_DP);

    const compliant = enforceMinTouchTarget(56, 48);
    expect(compliant.meets48dp).toBe(true);
  });

  it('guarantees WCAG AAA (>= 7:1) contrast on sunlight high-contrast guard tablet palette', () => {
    const textContrast = contrastRatio(
      SUNLIGHT_HIGH_CONTRAST_PALETTE.textPrimary,
      SUNLIGHT_HIGH_CONTRAST_PALETTE.background
    );
    const accentContrast = contrastRatio(
      SUNLIGHT_HIGH_CONTRAST_PALETTE.accent,
      SUNLIGHT_HIGH_CONTRAST_PALETTE.background
    );
    const dangerContrast = contrastRatio(
      SUNLIGHT_HIGH_CONTRAST_PALETTE.danger,
      SUNLIGHT_HIGH_CONTRAST_PALETTE.background
    );

    expect(textContrast).toBeGreaterThanOrEqual(7.0);
    expect(accentContrast).toBeGreaterThanOrEqual(7.0);
    expect(dangerContrast).toBeGreaterThanOrEqual(7.0);
  });

  it('expands button height and line-height cleanly at 200% system font scaling', () => {
    const scaled = computeScaledTextMetrics(16, 2.0);
    expect(scaled.effectiveScale).toBe(2.0);
    expect(scaled.renderedFontSize).toBe(32);
    expect(scaled.recommendedLineHeight).toBeGreaterThanOrEqual(44);
    // Container must be strictly taller than rendered lineHeight so text never clips
    expect(scaled.minButtonHeightDp).toBeGreaterThan(scaled.recommendedLineHeight);
  });
});

describe('Android 14/15/16 & iOS Permission Revocation Matrix', () => {
  it('detects revoked Exact Alarms, Draw Over Other Apps, and Nearby Devices on Android 14/15/16 with safe fallbacks', () => {
    for (const platform of ['ANDROID_14', 'ANDROID_15', 'ANDROID_16'] as const) {
      const result = evaluateOsPermissionMatrix({
        platform,
        granted: {
          EXACT_ALARMS: false,
          OVERLAY_DRAW_OVER_APPS: false,
          NEARBY_DEVICES_BLUETOOTH: false,
          PUSH_NOTIFICATIONS: true,
        },
      });

      expect(result.allGranted).toBe(false);
      expect(result.recoveries).toHaveLength(3);

      const byPerm = Object.fromEntries(result.recoveries.map((r) => [r.permission, r]));
      expect(byPerm.EXACT_ALARMS.degradedFallbackMode).toBe('FCM_HIGH_PRIORITY_PUSH_WITH_PSTN_IVR');
      expect(byPerm.OVERLAY_DRAW_OVER_APPS.settingsIntent).toContain('MANAGE_OVERLAY_PERMISSION');
      expect(byPerm.NEARBY_DEVICES_BLUETOOTH.degradedFallbackMode).toBe('OFFLINE_TOTP_KEYPAD_PIN_FALLBACK');
    }
  });

  it('reports allGranted when iOS Bluetooth and Push permissions are granted', () => {
    const res = evaluateOsPermissionMatrix({
      platform: 'IOS',
      granted: {
        EXACT_ALARMS: false, // iOS does not use Android exact alarms
        OVERLAY_DRAW_OVER_APPS: false,
        NEARBY_DEVICES_BLUETOOTH: true,
        PUSH_NOTIFICATIONS: true,
      },
    });
    expect(res.allGranted).toBe(true);
    expect(res.recoveries).toHaveLength(0);
  });
});
