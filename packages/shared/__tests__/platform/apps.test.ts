jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: undefined } }));

import apps from '@/platform/apps.json';
import { ownsRoute } from '@/platform/routeRules';
import { currentApp, currentAppId, findOwningApp, homeForRoles, roleAllowed, type AppDefinition } from '@/platform/currentApp';

const registry = apps as unknown as Record<string, AppDefinition>;

describe('app registry', () => {
  it('gives every app a unique identifier, scheme and slug', () => {
    for (const key of ['identifier', 'scheme', 'slug'] as const) {
      const values = Object.values(registry).map((a) => a[key]);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('ships every landing page and hub tile in the app that links to it', () => {
    for (const [id, app] of Object.entries(registry)) {
      const targets = [app.home, ...Object.values(app.roleHomes ?? {}), ...app.hub.map((h) => h.route)];
      for (const target of targets.filter((t) => t !== '/home')) {
        expect([id, target, ownsRoute(app, target.slice(1))]).toEqual([id, target, true]);
      }
    }
  });

  it('keeps operational screens out of Community', () => {
    for (const route of ['guard/tabs/scan', 'vendor/tabs/dashboard', 'mobility/driver', 'health/provider']) {
      expect(ownsRoute(registry.community, route)).toBe(false);
    }
    expect(ownsRoute(registry.community, 'mobility/book')).toBe(true);
  });

  it('matches whole path segments only', () => {
    expect(ownsRoute(registry.community, 'vendors')).toBe(true);
    expect(ownsRoute(registry.gate, 'guardians')).toBe(false);
  });
});

describe('current app', () => {
  it('falls back to Community when no app is configured', () => {
    expect(currentAppId).toBe('community');
    expect(currentApp.home).toBe('/tabs/feed');
  });

  it('finds the app that ships a screen this one does not', () => {
    expect(findOwningApp('/guard/walk-in?x=1')?.name).toBe('Mana Gate');
    expect(findOwningApp('/jewellery/merchant')?.name).toBe('Mana Partner');
    expect(findOwningApp('/mobility/driver/onboard')?.name).toBe('Mana Field');
  });

  it('limits Gate to security roles', () => {
    expect(roleAllowed(['GUARD'], registry.gate)).toBe(true);
    expect(roleAllowed(['RESIDENT', 'VENDOR'], registry.gate)).toBe(false);
    expect(roleAllowed(['RESIDENT'], registry.partner)).toBe(true);
  });

  it('sends vendors to the vendor portal and other partners to the hub', () => {
    expect(homeForRoles(['VENDOR'], registry.partner)).toBe('/vendor/tabs/dashboard');
    expect(homeForRoles(['RESIDENT'], registry.partner)).toBe('/home');
  });
});
