export interface ModuleSubmoduleDef {
  key: string;
  label: string;
}

export interface ModuleCatalogDef {
  key: string;
  label: string;
  category: string;
  sortOrder: number;
  parentModuleKey?: string | null;
  aliases?: string[];
  submodules?: ModuleSubmoduleDef[];
}

export interface ModuleCatalogResponse {
  version: string;
  modules: ModuleCatalogDef[];
  aliases: Record<string, string>;
}

export const CANONICAL_MODULES: ModuleCatalogDef[] = [
  { key: 'COMMUNITY_FEED', label: 'Community Feed', category: 'COMMUNITY', sortOrder: 1 },
  { key: 'COMMUNITY_PINS', label: 'Community Pins', category: 'COMMUNITY', sortOrder: 2, parentModuleKey: 'COMMUNITY_FEED' },
  { key: 'NOTICES', label: 'Notices', category: 'COMMUNITY', sortOrder: 3, aliases: ['BROADCAST', 'ANNOUNCEMENT'] },
  { key: 'POLLS', label: 'Polls', category: 'COMMUNITY', sortOrder: 4, aliases: ['VOTING'] },
  { key: 'GOVERNANCE', label: 'Governance & AGM', category: 'GOVERNANCE', sortOrder: 5, parentModuleKey: 'COMMUNITY_MGMT' },

  { key: 'VISITORS', label: 'Visitors', category: 'SECURITY_ACCESS', sortOrder: 6, aliases: ['GATE'] },
  { key: 'GUARDS', label: 'Guards & Patrol Ops', category: 'SECURITY_ACCESS', sortOrder: 7, parentModuleKey: 'VISITORS', aliases: ['SECURITY'] },
  { key: 'PARKING', label: 'Parking, ANPR & EV', category: 'SECURITY_ACCESS', sortOrder: 8, parentModuleKey: 'VISITORS', aliases: ['PARKING_MGMT'] },
  { key: 'SAFETY', label: 'Safety & Command Center', category: 'SECURITY_ACCESS', sortOrder: 9, parentModuleKey: 'VISITORS' },
  { key: 'EMERGENCY', label: 'Emergency & SOS', category: 'SECURITY_ACCESS', sortOrder: 10, aliases: ['SOS'] },

  { key: 'BOOKINGS', label: 'Bookings', category: 'FACILITIES_OPS', sortOrder: 11, aliases: ['AMENITY_MGMT', 'FACILITIES', 'AMENITIES'] },
  { key: 'CLUBHOUSE_POS', label: 'Clubhouse POS', category: 'FACILITIES_OPS', sortOrder: 12, parentModuleKey: 'BOOKINGS' },
  { key: 'HELPDESK', label: 'Helpdesk', category: 'FACILITIES_OPS', sortOrder: 13, aliases: ['HELPDESK_MGMT', 'COMPLAINTS', 'ISSUES'] },
  { key: 'MAINTENANCE', label: 'Maintenance', category: 'FACILITIES_OPS', sortOrder: 14, parentModuleKey: 'COMMUNITY_MGMT', aliases: ['AMC', 'ASSETS'] },
  { key: 'IOT_MGMT', label: 'IoT & Smart Metering', category: 'FACILITIES_OPS', sortOrder: 15, parentModuleKey: 'COMMUNITY_MGMT', aliases: ['IOT', 'SUBMETERS', 'SMART_HOME', 'AUTOMATION'] },
  { key: 'COMMUNITY_MGMT', label: 'Community Mgmt', category: 'FACILITIES_OPS', sortOrder: 16, aliases: ['PROCUREMENT', 'PROJECTS', 'INVENTORY'] },
  { key: 'BUILDER_HANDOVER', label: 'Builder Handover', category: 'FACILITIES_OPS', sortOrder: 17, parentModuleKey: 'COMMUNITY_MGMT' },

  { key: 'FINANCE_MGMT', label: 'Finance Mgmt', category: 'FINANCE_PAYMENTS', sortOrder: 18, aliases: ['SOCIETY_FINANCE', 'BILLING'] },
  { key: 'PAYMENTS', label: 'Mana Pay & BBPS', category: 'FINANCE_PAYMENTS', sortOrder: 19, parentModuleKey: 'FINANCE_MGMT', aliases: ['MANA_PAY', 'WALLET', 'BBPS'] },
  { key: 'PERSONAL_FINANCE', label: 'Personal Finance & Wealth', category: 'FINANCE_PAYMENTS', sortOrder: 20, parentModuleKey: 'FINANCE_MGMT', aliases: ['MY_MONEY', 'MANA_SPLIT'] },
  { key: 'INSURANCE', label: 'Insurance Hub', category: 'FINANCE_PAYMENTS', sortOrder: 21 },

  { key: 'SPORTS', label: 'Sports', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 22, aliases: ['TOURNAMENTS', 'SPORTS_MAIN', 'SPORTS_LEAGUE'] },
  { key: 'EVENTS', label: 'Events', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 23, aliases: ['CALENDAR', 'EXPERIENCES'] },
  { key: 'SOCIAL_CIRCLES', label: 'Social Circles & Kitty Party', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 24, parentModuleKey: 'EVENTS', aliases: ['KITTY_PARTY', 'SOCIAL'] },
  { key: 'ENTERTAINMENT', label: 'Entertainment & Movies', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 25, aliases: ['MOVIES'] },
  { key: 'DISCOVER', label: 'Discover', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 26, aliases: ['COMMUNITY_GRAPH'] },
  { key: 'JOBS', label: 'Jobs & Referrals', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 27, aliases: ['CPN'] },
  { key: 'TRIPS', label: 'Community Trips', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 28, aliases: ['COMMUTE', 'MOBILITY'] },
  { key: 'MANAKIT_TOOLS', label: 'ManaKit Tools', category: 'LIFESTYLE_ENGAGEMENT', sortOrder: 29, aliases: ['MANAKIT', 'MKIT'] },

  { key: 'MARKETPLACE', label: 'Marketplace', category: 'COMMERCE_SERVICES', sortOrder: 30, aliases: ['BAZAAR', 'AUCTIONS', 'MARKET'] },
  { key: 'COMMERCE', label: 'Commerce', category: 'COMMERCE_SERVICES', sortOrder: 31 },
  { key: 'JEWELLERY', label: 'Jewellery & Try-On', category: 'COMMERCE_SERVICES', sortOrder: 32 },
  { key: 'GROUP_BUYING', label: 'Group Buying', category: 'COMMERCE_SERVICES', sortOrder: 33 },
  { key: 'COMMUNITY_OFFERS', label: 'Mana Deals & AdTech', category: 'COMMERCE_SERVICES', sortOrder: 34, parentModuleKey: 'COMMERCE', aliases: ['DEALS', 'ADTECH', 'OFFERS'] },
  { key: 'FOOD_OS', label: 'Food & Lifestyle', category: 'COMMERCE_SERVICES', sortOrder: 35, aliases: ['FOOD', 'FRESH_KITCHEN', 'DAILY_BASKET', 'MANA_FRESH'] },
  { key: 'VENDOR_MANAGEMENT', label: 'Vendor Management', category: 'COMMERCE_SERVICES', sortOrder: 36, aliases: ['VENDOR'] },
  { key: 'SERVICE_PLATFORM', label: 'Service Platform', category: 'COMMERCE_SERVICES', sortOrder: 37, aliases: ['SERVICES'] },
  { key: 'HOME_SERVICES', label: 'Home Services, Pets & Vehicle Care', category: 'COMMERCE_SERVICES', sortOrder: 38, parentModuleKey: 'SERVICE_PLATFORM', aliases: ['DAILY_HELP', 'PETS', 'VEHICLE_CARE'] },

  { key: 'ACADEMY', label: 'Academy Hub', category: 'EDUCATION_HEALTH', sortOrder: 39, aliases: ['LEARNING'] },
  { key: 'EDUCATION', label: 'Education Institution ERP', category: 'EDUCATION_HEALTH', sortOrder: 40 },
  { key: 'HEALTH', label: 'Health, Wellness & HealthGuard', category: 'EDUCATION_HEALTH', sortOrder: 41, aliases: ['HEALTHCARE', 'HEALTHGUARD', 'HEALTH_GUARD', 'WELLNESS', 'WELLNESS_BASKET'] },

  { key: 'CPOS', label: 'Property OS & CRM', category: 'ENTERPRISE_ADMIN', sortOrder: 42 },
  { key: 'HRM', label: 'Workforce HRM & Payroll', category: 'ENTERPRISE_ADMIN', sortOrder: 43, parentModuleKey: 'ADMIN_HUB' },
  { key: 'ADMIN_HUB', label: 'Admin Hub', category: 'ENTERPRISE_ADMIN', sortOrder: 44, aliases: ['ADMIN'] },
];

export const DEFAULT_MODULE_ALIASES: Record<string, string> = {
  ADMIN: 'ADMIN_HUB',
  AMENITY_MGMT: 'BOOKINGS',
  FACILITIES: 'BOOKINGS',
  AMENITIES: 'BOOKINGS',
  HELPDESK_MGMT: 'HELPDESK',
  COMPLAINTS: 'HELPDESK',
  ISSUES: 'HELPDESK',
  PARKING_MGMT: 'PARKING',
  MOVIES: 'ENTERTAINMENT',
  MANA_PAY: 'PAYMENTS',
  WALLET: 'PAYMENTS',
  BBPS: 'PAYMENTS',
  COMMUNITY_GRAPH: 'DISCOVER',
  DAILY_HELP: 'HOME_SERVICES',
  PETS: 'HOME_SERVICES',
  VEHICLE_CARE: 'HOME_SERVICES',
  SERVICES: 'SERVICE_PLATFORM',
  DEALS: 'COMMUNITY_OFFERS',
  ADTECH: 'COMMUNITY_OFFERS',
  OFFERS: 'COMMUNITY_OFFERS',
  MANAKIT: 'MANAKIT_TOOLS',
  MKIT: 'MANAKIT_TOOLS',
  HEALTHCARE: 'HEALTH',
  HEALTHGUARD: 'HEALTH',
  HEALTH_GUARD: 'HEALTH',
  WELLNESS: 'HEALTH',
  WELLNESS_BASKET: 'HEALTH',
  KITTY_PARTY: 'SOCIAL_CIRCLES',
  SOCIAL: 'SOCIAL_CIRCLES',
  SOCIETY_FINANCE: 'FINANCE_MGMT',
  BILLING: 'FINANCE_MGMT',
  MY_MONEY: 'PERSONAL_FINANCE',
  MANA_SPLIT: 'PERSONAL_FINANCE',
  PROCUREMENT: 'COMMUNITY_MGMT',
  PROJECTS: 'COMMUNITY_MGMT',
  INTELLIGENCE: 'COMMUNITY_MGMT',
  INVENTORY: 'COMMUNITY_MGMT',
  IOT: 'IOT_MGMT',
  SUBMETERS: 'IOT_MGMT',
  SMART_HOME: 'IOT_MGMT',
  AUTOMATION: 'IOT_MGMT',
  AI_CHAT: 'COMMUNITY_FEED',
  AI_CONCIERGE: 'COMMUNITY_FEED',
  AMC: 'MAINTENANCE',
  ASSETS: 'MAINTENANCE',
  CPN: 'JOBS',
  FOOD: 'FOOD_OS',
  FRESH_KITCHEN: 'FOOD_OS',
  DAILY_BASKET: 'FOOD_OS',
  MANA_FRESH: 'FOOD_OS',
  COMMUTE: 'TRIPS',
  MOBILITY: 'TRIPS',
  BAZAAR: 'MARKETPLACE',
  AUCTIONS: 'MARKETPLACE',
  MARKET: 'MARKETPLACE',
  VENDOR: 'VENDOR_MANAGEMENT',
  LEARNING: 'ACADEMY',
  BROADCAST: 'NOTICES',
  ANNOUNCEMENT: 'NOTICES',
  VOTING: 'POLLS',
  TOURNAMENTS: 'SPORTS',
  SPORTS_MAIN: 'SPORTS',
  SPORTS_LEAGUE: 'SPORTS',
  CALENDAR: 'EVENTS',
  EXPERIENCES: 'EVENTS',
  GATE: 'VISITORS',
  SECURITY: 'GUARDS',
  SOS: 'EMERGENCY',
};

const MODULE_LABELS: Record<string, string> = Object.fromEntries(
  CANONICAL_MODULES.map((m) => [m.key, m.label]),
);

let runtimeAliases: Record<string, string> = { ...DEFAULT_MODULE_ALIASES };

export function syncModuleCatalogAliases(catalog?: Partial<ModuleCatalogResponse> | null): void {
  if (!catalog) return;
  if (Array.isArray(catalog.modules)) {
    for (const mod of catalog.modules) {
      if (mod.key && mod.label) {
        MODULE_LABELS[mod.key.trim().toUpperCase()] = mod.label;
      }
    }
  }
  if (catalog.aliases && typeof catalog.aliases === 'object') {
    const merged: Record<string, string> = { ...DEFAULT_MODULE_ALIASES };
    for (const [alias, target] of Object.entries(catalog.aliases)) {
      const upperAlias = (alias || '').trim().toUpperCase();
      const upperTarget = (target || '').trim().toUpperCase();
      // Preserve Mobile's opt-in banner key without mapping it to COMMUNITY_FEED.
      if (!upperAlias || !upperTarget || upperAlias === 'COMMUNITY_HIGHLIGHT') continue;
      merged[upperAlias] = upperTarget;
    }
    runtimeAliases = merged;
  }
}

export function resolveCanonicalModuleKey(
  rawKey: string,
  aliasesMap: Record<string, string> = runtimeAliases,
): string {
  const normalized = (rawKey || '').trim().toUpperCase();
  if (!normalized) return '';
  return aliasesMap[normalized] ?? normalized;
}

export function isModuleEnabledInList(
  enabledModules: string[] | undefined | null,
  moduleKey: string,
  communityId: number | null | undefined,
  aliasesMap: Record<string, string> = runtimeAliases,
): boolean {
  const normalizedKey = (moduleKey || '').trim().toUpperCase();
  if (!normalizedKey) return false;

  // Community highlight banner stays hidden unless explicitly enabled by admin.
  if (normalizedKey === 'COMMUNITY_HIGHLIGHT' || normalizedKey === 'HIGHLIGHT_BANNER') {
    if (!enabledModules || enabledModules.length === 0) return false;
    const upperMods = new Set(enabledModules.map((m) => (m || '').trim().toUpperCase()));
    return upperMods.has('COMMUNITY_HIGHLIGHT') || upperMods.has('HIGHLIGHT_BANNER') || upperMods.has('HIGHLIGHTS');
  }

  // Users with no community retain unrestricted standalone access; community users fail closed when empty.
  if (!enabledModules || enabledModules.length === 0) {
    return communityId == null;
  }

  const rawEnabled = new Set(enabledModules.map((m) => (m || '').trim().toUpperCase()));
  const canonicalEnabled = new Set(
    enabledModules
      .filter(Boolean)
      .map((m) => resolveCanonicalModuleKey(m, aliasesMap)),
  );
  const canonicalTarget = resolveCanonicalModuleKey(normalizedKey, aliasesMap);
  return rawEnabled.has(normalizedKey) || canonicalEnabled.has(canonicalTarget);
}

export function getModuleDisplayLabel(moduleKey: string): string {
  const canonical = resolveCanonicalModuleKey(moduleKey);
  return MODULE_LABELS[canonical] ?? MODULE_LABELS[(moduleKey || '').trim().toUpperCase()] ?? moduleKey;
}
