import {
  CANONICAL_MODULES,
  DEFAULT_MODULE_ALIASES,
  getModuleDisplayLabel,
  isModuleEnabledInList,
  resolveCanonicalModuleKey,
  syncModuleCatalogAliases,
} from '@/constants/modules';

describe('Canonical v2 Module Catalog (Mobile)', () => {
  it('resolves all Mobile hasModule keys to canonical backend catalog keys', () => {
    const mobileKeys = [
      'BOOKINGS',
      'EMERGENCY',
      'EVENTS',
      'FACILITIES',
      'FINANCE_MGMT',
      'HELPDESK',
      'JEWELLERY',
      'MARKETPLACE',
      'NOTICES',
      'PAYMENTS',
      'POLLS',
      'SAFETY',
      'SPORTS',
      'VISITORS',
      'GOVERNANCE',
      'PARKING',
      'GUARDS',
      'HRM',
      'HOME_SERVICES',
      'IOT_MGMT',
      'COMMUNITY_OFFERS',
      'SOCIAL_CIRCLES',
      'PERSONAL_FINANCE',
      'MANAKIT_TOOLS',
      'HEALTH',
      'EDUCATION',
      'CPOS',
    ];
    const canonicalSet = new Set(CANONICAL_MODULES.map((m) => m.key));
    for (const k of mobileKeys) {
      expect(canonicalSet.has(resolveCanonicalModuleKey(k))).toBe(true);
    }
    expect(Object.keys(DEFAULT_MODULE_ALIASES).length).toBeGreaterThan(25);
  });

  it('enforces separated module boundaries while preserving aliases and COMMUNITY_HIGHLIGHT opt-in', () => {
    expect(isModuleEnabledInList(['ENTERTAINMENT'], 'MOVIES', 1)).toBe(true);
    expect(isModuleEnabledInList(['PARKING'], 'PARKING_MGMT', 1)).toBe(true);
    expect(isModuleEnabledInList(['VISITORS'], 'PARKING', 1)).toBe(false);
    expect(isModuleEnabledInList(['VISITORS'], 'GUARDS', 1)).toBe(false);
    expect(isModuleEnabledInList(['COMMUNITY_MGMT'], 'GOVERNANCE', 1)).toBe(false);
    expect(isModuleEnabledInList(['FINANCE_MGMT'], 'PERSONAL_FINANCE', 1)).toBe(false);

    // Community without enabledModules fails closed, standalone user (null communityId) fails open
    expect(isModuleEnabledInList([], 'SPORTS', 1)).toBe(false);
    expect(isModuleEnabledInList([], 'SPORTS', null)).toBe(true);

    // COMMUNITY_HIGHLIGHT remains hidden even when COMMUNITY_FEED is active unless explicitly enabled
    expect(isModuleEnabledInList(['COMMUNITY_FEED'], 'COMMUNITY_HIGHLIGHT', 1)).toBe(false);
    expect(isModuleEnabledInList(['COMMUNITY_HIGHLIGHT'], 'COMMUNITY_HIGHLIGHT', 1)).toBe(true);
  });

  it('provides display labels and syncs runtime aliases from backend catalog without breaking highlight gate', () => {
    expect(getModuleDisplayLabel('PARKING')).toBe('Parking, ANPR & EV');
    syncModuleCatalogAliases({
      version: 'v2',
      modules: [
        ...CANONICAL_MODULES,
        { key: 'MOBILE_PILOT', label: 'Mobile Pilot', category: 'PILOT', sortOrder: 99 },
      ],
      aliases: {
        PILOT_SHORT: 'MOBILE_PILOT',
        COMMUNITY_HIGHLIGHT: 'COMMUNITY_FEED',
      },
    });
    expect(resolveCanonicalModuleKey('PILOT_SHORT')).toBe('MOBILE_PILOT');
    expect(getModuleDisplayLabel('PILOT_SHORT')).toBe('Mobile Pilot');
    expect(isModuleEnabledInList(['COMMUNITY_FEED'], 'COMMUNITY_HIGHLIGHT', 1)).toBe(false);
  });
});
