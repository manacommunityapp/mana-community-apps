/**
 * Centralized Sports Scoring & Sports Admin Authorization Helpers.
 *
 * Ensures consistent role & permission checks across all sports scoring consoles,
 * modals, scorecards, race timers, and stream management screens without relying
 * on overly broad `isAnyAdmin` (which matches unrelated admins like FINANCE_ADMIN).
 */

export const SPORTS_SCORING_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'COMMUNITY_ADMIN',
  'SPORTS_ADMIN',
  'SPORTS_REFEREE',
] as const;

export const SPORTS_ADMIN_ACCESS_ROLES = [
  ...SPORTS_SCORING_ROLES,
  'SPORTS_TRAINER',
] as const;

export const SPORTS_SCORING_PERMISSIONS = [
  'Manage Live Scoring',
  'Manage Matches',
] as const;

export const SPORTS_PORTAL_PERMISSIONS = [
  'View Sports Dashboard',
  'Manage Tournaments',
  'Manage Matches',
  'Manage Live Scoring',
] as const;

export interface SportsAuthContext {
  user?: {
    role?: string | null;
    roles?: string[] | null;
    permissions?: string[] | null;
  } | null;
  roles?: string[];
  permissions?: string[];
  isSuperAdmin?: boolean;
  isAdmin?: boolean;
  hasRole?: (...roles: string[]) => boolean;
  hasPermission?: (permission: string) => boolean;
  hasAnyPermission?: (...permissions: string[]) => boolean;
}

function collectNormalizedRoles(auth: SportsAuthContext): string[] {
  const raw: string[] = [];
  if (Array.isArray(auth.roles)) raw.push(...auth.roles);
  if (Array.isArray(auth.user?.roles)) raw.push(...auth.user.roles);
  if (auth.user?.role) raw.push(...String(auth.user.role).split(','));

  const out: string[] = [];
  for (const r of raw) {
    const upper = String(r ?? '').trim().toUpperCase();
    const normalized = upper === 'SUPERADMIN' ? 'SUPER_ADMIN' : upper;
    if (normalized && !out.includes(normalized)) {
      out.push(normalized);
    }
  }
  return out;
}

function collectPermissions(auth: SportsAuthContext): string[] {
  const perms = new Set<string>();
  if (Array.isArray(auth.permissions)) {
    auth.permissions.forEach((p) => perms.add(p));
  }
  if (Array.isArray(auth.user?.permissions)) {
    auth.user.permissions.forEach((p) => perms.add(p));
  }
  return Array.from(perms);
}

/**
 * Returns true if the authenticated user is authorized to record/edit live scores,
 * manage match status, edit cricket scorecards, record race times, or manage streams.
 */
export function canScoreSportsMatch(auth: SportsAuthContext | null | undefined): boolean {
  if (!auth?.user) return false;
  if (auth.isSuperAdmin || auth.isAdmin) return true;

  if (auth.hasAnyPermission?.(...SPORTS_SCORING_PERMISSIONS)) return true;
  if (auth.hasPermission && SPORTS_SCORING_PERMISSIONS.some((p) => auth.hasPermission!(p))) {
    return true;
  }
  if (auth.hasRole?.(...SPORTS_SCORING_ROLES)) return true;

  const roles = collectNormalizedRoles(auth);
  if (roles.some((r) => (SPORTS_SCORING_ROLES as readonly string[]).includes(r))) {
    return true;
  }

  const perms = collectPermissions(auth);
  return perms.includes('*') || SPORTS_SCORING_PERMISSIONS.some((p) => perms.includes(p));
}

/**
 * Returns true if the authenticated user can access the Sports Admin portal
 * (includes SPORTS_TRAINER in addition to scoring roles).
 */
export function canAccessSportsPortal(auth: SportsAuthContext | null | undefined): boolean {
  if (!auth?.user) return false;
  if (canScoreSportsMatch(auth)) return true;

  if (auth.hasAnyPermission?.(...SPORTS_PORTAL_PERMISSIONS)) return true;
  if (auth.hasPermission && SPORTS_PORTAL_PERMISSIONS.some((p) => auth.hasPermission!(p))) {
    return true;
  }
  if (auth.hasRole?.(...SPORTS_ADMIN_ACCESS_ROLES)) return true;

  const roles = collectNormalizedRoles(auth);
  if (roles.some((r) => (SPORTS_ADMIN_ACCESS_ROLES as readonly string[]).includes(r))) {
    return true;
  }

  const perms = collectPermissions(auth);
  return perms.includes('*') || SPORTS_PORTAL_PERMISSIONS.some((p) => perms.includes(p));
}
