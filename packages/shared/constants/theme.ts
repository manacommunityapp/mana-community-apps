// ── Mana Mobile Suite Design System (Stitch Lavender-White + Midnight Dark) ──
export type ThemeMode = 'light' | 'dark';

export type ManaAppAccentId =
  | 'community'
  | 'gate'
  | 'partner'
  | 'field'
  | 'sports'
  | 'education'
  | 'healthpro'
  | 'manage'
  | 'workforce'
  | 'platform';

export interface AppAccentTheme {
  id: ManaAppAccentId;
  accent: string;
  accentDark: string;
  accentLight: string;
  accentText: string;
  icon: string;
  label: string;
}

export const APP_ACCENTS: Record<ManaAppAccentId, AppAccentTheme> = {
  community: {
    id: 'community',
    accent: '#004AC6',
    accentDark: '#003EA8',
    accentLight: '#DBE1FF',
    accentText: '#00174B',
    icon: 'business',
    label: 'Mana Community',
  },
  gate: {
    id: 'gate',
    accent: '#0891B2',
    accentDark: '#0E7490',
    accentLight: '#CFFAFE',
    accentText: '#164E63',
    icon: 'shield-checkmark',
    label: 'Mana Gate',
  },
  partner: {
    id: 'partner',
    accent: '#6D28D9',
    accentDark: '#5B21B6',
    accentLight: '#EDE9FE',
    accentText: '#4C1D95',
    icon: 'storefront',
    label: 'Mana Partner',
  },
  field: {
    id: 'field',
    accent: '#0284C7',
    accentDark: '#0369A1',
    accentLight: '#E0F2FE',
    accentText: '#0C4A6E',
    icon: 'bicycle',
    label: 'Mana Field',
  },
  sports: {
    id: 'sports',
    accent: '#047857',
    accentDark: '#065F46',
    accentLight: '#D1FAE5',
    accentText: '#064E3B',
    icon: 'trophy',
    label: 'Mana Sports',
  },
  education: {
    id: 'education',
    accent: '#4F46E5',
    accentDark: '#4338CA',
    accentLight: '#E0E7FF',
    accentText: '#312E81',
    icon: 'school',
    label: 'Mana Education',
  },
  healthpro: {
    id: 'healthpro',
    accent: '#0D9488',
    accentDark: '#0F766E',
    accentLight: '#CCFBF1',
    accentText: '#134E4A',
    icon: 'medkit',
    label: 'Mana Health Pro',
  },
  manage: {
    id: 'manage',
    accent: '#1E3A8A',
    accentDark: '#172554',
    accentLight: '#DBEAFE',
    accentText: '#1E3A8A',
    icon: 'grid',
    label: 'Mana Manage',
  },
  workforce: {
    id: 'workforce',
    accent: '#0369A1',
    accentDark: '#075985',
    accentLight: '#E0F2FE',
    accentText: '#0C4A6E',
    icon: 'id-card',
    label: 'Mana Workforce',
  },
  platform: {
    id: 'platform',
    accent: '#1E293B',
    accentDark: '#0F172A',
    accentLight: '#E2E8F0',
    accentText: '#0F172A',
    icon: 'pulse',
    label: 'Mana Control',
  },
};

export function getAppAccent(appId?: string): AppAccentTheme {
  if (appId && appId in APP_ACCENTS) {
    return APP_ACCENTS[appId as ManaAppAccentId];
  }
  return APP_ACCENTS.community;
}

export interface ManaThemePalette {
  mode: ThemeMode;
  isDark: boolean;
  appBg: string;
  appBgEnd: string;
  surface: string;
  surfaceSubtle: string;
  surfaceMuted: string;
  surfaceGlass: string;
  border: string;
  borderLight: string;
  borderStrong: string;
  borderHighlight: string;
  primary: string;
  primaryDeep: string;
  primaryMid: string;
  onPrimary: string;
  primaryGradient: readonly [string, string];
  primaryLight: string;
  onPrimaryContainer: string;
  primaryBorder: string;
  accent: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  eyebrow: string;
  link: string;
  success: string;
  onSuccess: string;
  successLight: string;
  onSuccessContainer: string;
  successGradient: readonly [string, string];
  danger: string;
  onError: string;
  dangerLight: string;
  onErrorContainer: string;
  dangerGradient: readonly [string, string];
  warning: string;
  onWarning: string;
  warningLight: string;
  onWarningContainer: string;
  info: string;
  onInfo: string;
  infoLight: string;
  onInfoContainer: string;
  highlightCardBg: string;
  highlightCardBorder: string;
  dockBg: string;
  dockBorder: string;
  dockInactiveIcon: string;
  overlay: string;
  statusBar: 'dark' | 'light';
}

export const LIGHT_PALETTE: ManaThemePalette = {
  mode: 'light',
  isDark: false,
  appBg: '#FAF8FF',
  appBgEnd: '#F2F3FF',
  surface: '#FFFFFF',
  surfaceSubtle: '#F2F3FF',
  surfaceMuted: '#EAEDFF',
  surfaceGlass: '#FFFFFF',
  border: '#E2E7FF',
  borderLight: '#E2E7FF',
  borderStrong: '#C3C6D6',
  borderHighlight: '#FEA61999',
  primary: '#004AC6',
  primaryDeep: '#003EA8',
  primaryMid: '#2563EB',
  onPrimary: '#FFFFFF',
  primaryGradient: ['#004AC6', '#2563EB'] as const,
  primaryLight: '#DBE1FF',
  onPrimaryContainer: '#00174B',
  primaryBorder: '#B4C5FF',
  accent: '#004AC6',
  text: '#131B2E',
  textSecondary: '#434655',
  textMuted: '#5B5E6C',
  eyebrow: '#434655',
  link: '#004AC6',
  success: '#006247',
  onSuccess: '#FFFFFF',
  successLight: '#D1FAE5',
  onSuccessContainer: '#003D2B',
  successGradient: ['#006247', '#007D5C'] as const,
  danger: '#BA1A1A',
  onError: '#FFFFFF',
  dangerLight: '#FFDAD6',
  onErrorContainer: '#410002',
  dangerGradient: ['#BA1A1A', '#DC2626'] as const,
  warning: '#855300',
  onWarning: '#FFFFFF',
  warningLight: '#FEF3C7',
  onWarningContainer: '#4D2F00',
  info: '#004AC6',
  onInfo: '#FFFFFF',
  infoLight: '#DBE1FF',
  onInfoContainer: '#00174B',
  highlightCardBg: '#131B2E',
  highlightCardBorder: '#2563EB66',
  dockBg: '#FFFFFF',
  dockBorder: '#E2E7FF',
  dockInactiveIcon: '#5B5E6C',
  overlay: 'rgba(19, 27, 46, 0.56)',
  statusBar: 'dark',
};

export const DARK_PALETTE: ManaThemePalette = {
  mode: 'dark',
  isDark: true,
  appBg: '#06081A',
  appBgEnd: '#0B0F2E',
  surface: '#131942',
  surfaceSubtle: '#0B0F2E',
  surfaceMuted: '#1B2252',
  surfaceGlass: '#131942',
  border: '#252C52',
  borderLight: '#252C52',
  borderStrong: '#3D4675',
  borderHighlight: 'rgba(254, 166, 25, 0.55)',
  primary: '#B4C5FF',
  primaryDeep: '#8CA8FF',
  primaryMid: '#818CF8',
  onPrimary: '#002A78',
  primaryGradient: ['#1D4ED8', '#4F46E5'] as const,
  primaryLight: '#003EA8',
  onPrimaryContainer: '#DBE1FF',
  primaryBorder: '#3D4675',
  accent: '#B4C5FF',
  text: '#EEF0FF',
  textSecondary: '#C3C6D6',
  textMuted: '#8D90A0',
  eyebrow: '#8D90A0',
  link: '#B4C5FF',
  success: '#6EE7B7',
  onSuccess: '#003827',
  successLight: '#00513A',
  onSuccessContainer: '#D1FAE5',
  successGradient: ['#006247', '#007D5C'] as const,
  danger: '#FFB4AB',
  onError: '#690005',
  dangerLight: '#93000A',
  onErrorContainer: '#FFDAD6',
  dangerGradient: ['#BA1A1A', '#DC2626'] as const,
  warning: '#FCD34D',
  onWarning: '#452A00',
  warningLight: '#663F00',
  onWarningContainer: '#FEF3C7',
  info: '#B4C5FF',
  onInfo: '#002A78',
  infoLight: '#003EA8',
  onInfoContainer: '#DBE1FF',
  highlightCardBg: '#161B47',
  highlightCardBorder: '#3D4675',
  dockBg: '#131942',
  dockBorder: '#252C52',
  dockInactiveIcon: '#8D90A0',
  overlay: 'rgba(2, 4, 16, 0.78)',
  statusBar: 'light',
};

export function getPalette(mode: ThemeMode): ManaThemePalette {
  return mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}

// Backward-compatible static THEME alias used across screens
export const THEME = {
  brand:         '#2563EB',
  brandDark:     '#004AC6',
  brandLight:    '#DBE1FF',
  brandBorder:   '#B4C5FF',
  loss:          '#BA1A1A',
  lossDark:      '#93000A',
  lossLight:     '#FFDAD6',
  lossBorder:    '#FCA5A5',
  surface:       '#FFFFFF',
  surfaceSubtle: '#F2F3FF',
  surfaceMuted:  '#EAEDFF',
  background:    '#FAF8FF',
  backgroundAlt: '#F2F3FF',
  headerBg:      '#FAF8FF',
  headerBorder:  '#E2E7FF',
  border:        '#E2E7FF',
  borderMedium:  '#C3C6D6',
  textPrimary:   '#131B2E',
  textSecondary: '#434655',
  textMuted:     '#5B5E6C',
  indigo:        '#2563EB',
  indigoLight:   '#DBE1FF',
  amber:         '#FEA619',
  amberLight:    '#FEF3C7',
  text:          '#131B2E',
  muted:         '#5B5E6C',
  primary:       '#004AC6',
  card:          '#FFFFFF',
} as const;

export default THEME;
