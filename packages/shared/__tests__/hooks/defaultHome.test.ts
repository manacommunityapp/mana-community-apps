// Sign-in and the role switcher share one rule for where a user starts.
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'partner' } } } }));
jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import { defaultHomeForRoles } from '@/hooks/useRoleSwitcher';
import { currentApp, currentAppId, homeForRoles } from '@/platform/currentApp';

describe('defaultHomeForRoles (Partner app)', () => {
  it('starts a vendor who also lives in the society in the vendor portal, however the roles are written', () => {
    expect(currentAppId).toBe('partner');
    expect(defaultHomeForRoles(['RESIDENT', 'VENDOR'])).toBe('/vendor/tabs/dashboard');
    expect(defaultHomeForRoles(['RESIDENT,VENDOR'])).toBe('/vendor/tabs/dashboard');
  });

  it("skips a portal this app does not ship and falls back to this app's home", () => {
    expect(defaultHomeForRoles(['GUARD'])).toBe(homeForRoles(['GUARD']));
    expect(defaultHomeForRoles(['GUARD', 'VENDOR'])).toBe('/vendor/tabs/dashboard');
    expect(defaultHomeForRoles(['RESIDENT'])).toBe(homeForRoles(['RESIDENT']));
    expect(defaultHomeForRoles([])).toBe(currentApp.home);
  });

  it('routes Fresh packing and kitchen staff directly to their operational Partner screens', () => {
    expect(defaultHomeForRoles(['RESIDENT', 'PACKING_STAFF'])).toBe('/vendor/fresh/packing-manifest');
    expect(defaultHomeForRoles(['USER', 'PRODUCTION_MANAGER'])).toBe('/vendor/fresh/production');
  });
});
