export type OemVendor =
  | 'XIAOMI_MIUI'
  | 'VIVO_ORIGINOS'
  | 'OPPO_COLOROS'
  | 'SAMSUNG_ONEUI'
  | 'STOCK_ANDROID'
  | 'APPLE_IOS';

export type AppLifecycleState =
  | 'FOREGROUND'
  | 'BACKGROUND'
  | 'KILLED_APP'
  | 'ANDROID_DOZE'
  | 'OEM_BATTERY_SAVER';

export interface OemWakeupEvaluationResult {
  oemVendor: OemVendor;
  appState: AppLifecycleState;
  reliablePushWakeup: boolean;
  recommendedFallbackChannel: string;
  diagnostics: string[];
}

export interface FamilyResolutionRaceResult {
  winningDeviceId: string;
  winningDecision: string;
  secondAttemptRejected: boolean;
  stillRingingDeviceCount: number;
  missedCallBadgesCreated: number;
}
