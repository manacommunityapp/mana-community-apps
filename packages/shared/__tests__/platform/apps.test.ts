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

  it('gives every app its own Expo project, so it can get a push token', () => {
    const ids = Object.values(registry).map((a) => (a as unknown as { easProjectId?: string }).easProjectId);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ships every landing page and hub tile in the app that links to it', () => {
    for (const [id, app] of Object.entries(registry)) {
      const targets = [app.home, ...Object.values(app.roleHomes ?? {}), ...app.hub.map((h) => h.route)];
      for (const target of targets.filter((t) => t !== '/home')) {
        expect([id, target, ownsRoute(app, target.slice(1))]).toEqual([id, target, true]);
      }
    }
  });

  it('keeps operational, internal diagnostic, and web-first screens out of public consumer builds', () => {
    for (const route of [
      'guard/tabs/scan',
      'vendor/tabs/dashboard',
      'mobility/driver',
      'health/provider',
      'forensics',
      'recovery',
      'intercom-matrix',
      'finance/accounting',
      'finance/tally-export',
      'admin/bulk-upload',
      'automation',
      'ops/watchlist-check',
    ]) {
      expect(ownsRoute(registry.community, route)).toBe(false);
    }
    expect(ownsRoute(registry.gate, 'ops/watchlist-check')).toBe(true);
    expect(ownsRoute(registry.gate, 'intercom-matrix')).toBe(false);
    expect(ownsRoute(registry.community, 'mobility/book')).toBe(true);
    for (const hrmRoute of ['hrm/attendance', 'hrm/leaves', 'hrm/apply-leave', 'hrm/payslips', 'hrm/shifts', 'hrm/profile']) {
      expect(ownsRoute(registry.field, hrmRoute)).toBe(true);
    }
    expect(ownsRoute(registry.field, 'hrm/approvals')).toBe(false);
    expect(ownsRoute(registry.field, 'hrm/analytics')).toBe(false);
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

  it('limits Gate, Field, and HealthPro to their authorized roles and capabilities', () => {
    expect(roleAllowed(['GUARD'], registry.gate)).toBe(true);
    expect(roleAllowed(['RESIDENT', 'VENDOR'], registry.gate)).toBe(false);
    expect(roleAllowed(['RESIDENT'], registry.partner)).toBe(true);
    expect(roleAllowed(['RESIDENT'], registry.field)).toBe(false);
    expect(roleAllowed(['FIELD_DRIVER'], registry.field)).toBe(true);
    expect(roleAllowed(['FIELD_DELIVERY'], registry.field)).toBe(true);
    expect(roleAllowed(['RESIDENT'], registry.healthpro)).toBe(false);
    expect(roleAllowed(['HEALTH_DOCTOR'], registry.healthpro)).toBe(true);
  });

  it('limits Manage to committee, facility and helpdesk roles', () => {
    for (const role of ['COMMITTEE_MEMBER', 'FACILITY_MANAGER', 'HELPDESK_AGENT', 'ACCOUNTANT', 'ADMIN']) {
      expect([role, roleAllowed([role], registry.manage)]).toEqual([role, true]);
    }
    expect(roleAllowed(['RESIDENT'], registry.manage)).toBe(false);
    expect(roleAllowed(['STAFF'], registry.manage)).toBe(false);
    expect(roleAllowed(['GUARD'], registry.manage)).toBe(false);
  });

  it('ships society operations in Manage but keeps platform admin on the web', () => {
    for (const route of ['admin-role/tabs/dashboard', 'admin/members', 'helpdesk', 'maintenance/generator', 'amc',
      'inventory/audit', 'projects/create', 'governance/elections', 'iot/meters', 'meter']) {
      expect([route, ownsRoute(registry.manage, route)]).toEqual([route, true]);
    }
    for (const route of ['admin/roles', 'admin/assign-role', 'admin/audit-logs', 'admin/privacy', 'finance/tally-export', 'hrm', 'tabs/feed']) {
      expect([route, ownsRoute(registry.manage, route)]).toEqual([route, false]);
    }
  });

  it('lets HR employees and managers into Workforce by their HRM capabilities', () => {
    expect(registry.workforce.workforceGate).toBe(true);
    for (const role of ['STAFF', 'HR_EMPLOYEE', 'HR_LINE_MANAGER', 'HR_ADMIN']) {
      expect([role, roleAllowed([role], registry.workforce)]).toEqual([role, true]);
    }
    expect(roleAllowed(['RESIDENT'], registry.workforce)).toBe(false);
    expect(roleAllowed(['FIELD_DRIVER'], registry.workforce)).toBe(false);
  });

  it('ships all of HRM in Workforce, including the management screens Community leaves out', () => {
    for (const route of ['hrm', 'hrm/punch', 'hrm/approvals', 'hrm/analytics', 'hrm/compliance', 'hrm/forecasting', 'hrm/integrations', 'ops/attendance']) {
      expect([route, ownsRoute(registry.workforce, route)]).toEqual([route, true]);
    }
    expect(ownsRoute(registry.workforce, 'admin')).toBe(false);
    expect(findOwningApp('/hrm/analytics')?.name).toBe('Mana Workforce');
  });

  it('waits for workforce capabilities only where records grant access', () => {
    const gated = Object.entries(registry).filter(([, app]) => app.workforceGate).map(([id]) => id).sort();
    expect(gated).toEqual(['field', 'healthpro', 'workforce']);
  });

  it('hosts the clubhouse counter and lobby display in Gate only', () => {
    for (const route of ['device-mode', 'device-mode/counter', 'lobby-display']) {
      expect([route, ownsRoute(registry.gate, route)]).toEqual([route, true]);
      expect([route, ownsRoute(registry.community, route)]).toEqual([route, false]);
      expect([route, ownsRoute(registry.manage, route)]).toEqual([route, false]);
    }
    expect(ownsRoute(registry.community, 'admin-role/devices')).toBe(true);
    expect(ownsRoute(registry.manage, 'admin-role/devices')).toBe(true);
  });

  it('lets counter and display staff into Gate and sends them to tablet setup', () => {
    expect(roleAllowed(['STAFF'], registry.gate)).toBe(true);
    expect(roleAllowed(['FACILITY_MANAGER'], registry.gate)).toBe(true);
    expect(roleAllowed(['RESIDENT'], registry.gate)).toBe(false);
    expect(homeForRoles(['STAFF'], registry.gate)).toBe('/device-mode');
    expect(homeForRoles(['ADMIN'], registry.gate)).toBe('/device-mode');
    expect(homeForRoles(['GUARD'], registry.gate)).toBe('/guard/tabs/dashboard');
  });

  it('sends vendors to the vendor portal and other partners to the hub', () => {
    expect(homeForRoles(['VENDOR'], registry.partner)).toBe('/vendor/tabs/dashboard');
    expect(homeForRoles(['RESIDENT'], registry.partner)).toBe('/home');
  });
});
