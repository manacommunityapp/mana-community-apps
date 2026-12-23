import apps from './apps.json';
import { ownsRoute } from './routeRules';

export type AppId = keyof typeof apps;

export interface HubItem {
  title: string;
  subtitle: string;
  icon: string;
  route: string;
  /** Hide the tile unless the user holds one of these roles. The server still enforces access. */
  roles?: string[];
}

export interface AppDefinition {
  name: string;
  slug: string;
  scheme: string;
  identifier: string;
  tagline: string;
  /** Where signed-out users land. */
  entry: string;
  /** Where signed-in users land unless `roleHomes` matches. */
  home: string;
  roleHomes?: Record<string, string>;
  /** Fixed sign-in role, or null to let the user pick. */
  loginRole: string | null;
  selfRegister: boolean;
  /** Roles allowed to use the app at all; null means any signed-in user. */
  allowedRoles: string[] | null;
  /**
   * Wait for the server's workforce capabilities (driver, technician, doctor, HR employee records)
   * before deciding the account has no role for this app.
   */
  workforceGate?: boolean;
  include: string[];
  exclude: string[];
  hub: HubItem[];
}

const registry = apps as unknown as Record<AppId, AppDefinition>;

function readConfiguredAppId(): string | undefined {
  try {
    // Load lazily so Jest/Node service tests that don't mock expo-constants don't crash importing requestQueue/authService.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-constants');
    const Constants = mod?.default ?? mod;
    return Constants?.expoConfig?.extra?.manaApp as string | undefined;
  } catch {
    return undefined;
  }
}

/** Set per app in app.config.js (`extra.manaApp`). */
const configuredId = readConfiguredAppId();

export const currentAppId: AppId = configuredId && configuredId in registry ? (configuredId as AppId) : 'community';
export const currentApp: AppDefinition = registry[currentAppId];

const normalize = (path: string) => path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');

/** The other app that ships `path`, if this one does not. */
export function findOwningApp(path: string): AppDefinition | null {
  const route = normalize(path);
  if (!route) return null;
  const others = (Object.keys(registry) as AppId[]).filter((id) => id !== currentAppId);
  // Prefer a dedicated app over Community, whose wildcard would match first.
  others.sort((a, b) => Number(a === 'community') - Number(b === 'community'));
  const owner = others.find((id) => ownsRoute(registry[id], route));
  return owner ? registry[owner] : null;
}

export function currentAppOwns(path: string): boolean {
  return ownsRoute(currentApp, normalize(path));
}

export function roleAllowed(roles: string[], app: AppDefinition = currentApp): boolean {
  return !app.allowedRoles || roles.some((r) => app.allowedRoles!.includes(r));
}

export function homeForRoles(roles: string[], app: AppDefinition = currentApp): string {
  const role = roles.find((r) => app.roleHomes?.[r]);
  return role ? app.roleHomes![role] : app.home;
}
