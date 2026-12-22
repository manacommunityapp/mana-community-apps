/**
 * Who may set up each kind of society tablet in Mana Gate. Matches
 * CommunityDeviceController on the server (role names as the app normalises them,
 * so BOOKINGS_ADMIN arrives as FACILITY_MANAGER).
 */
export const COUNTER_SETUP_ROLES = [
  'SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'SECRETARY', 'PRESIDENT',
  'FACILITY_MANAGER', 'FACILITY_ADMIN', 'MANAGER', 'STAFF', 'GUARD', 'SECURITY',
] as const;

export const DISPLAY_SETUP_ROLES = [
  'SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'ESTATE_MANAGER', 'SECRETARY', 'PRESIDENT',
  'FACILITY_MANAGER', 'FACILITY_ADMIN', 'MANAGER',
] as const;

export const GATE_ROLES = ['GUARD', 'SECURITY'] as const;

export const holdsAny = (roles: readonly string[], allowed: readonly string[]): boolean =>
  roles.some((r) => allowed.includes(r));
