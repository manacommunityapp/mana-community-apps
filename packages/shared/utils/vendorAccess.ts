export type FreshStaffRole =
  | 'VENDOR_OWNER'
  | 'VENDOR_MANAGER'
  | 'CATALOGUE_MANAGER'
  | 'INVENTORY_MANAGER'
  | 'PRODUCTION_MANAGER'
  | 'QUALITY_MANAGER'
  | 'PACKING_STAFF'
  | 'DELIVERY_STAFF'
  | 'VENDOR_ACCOUNTANT';

export interface VendorStaffMembership {
  id: number;
  vendorId: number;
  vendorBusinessName?: string | null;
  userId: number;
  vendorRole: FreshStaffRole | string;
  isActive?: boolean | null;
}

export const PARTNER_FINANCIAL_STAFF_ROLES = new Set<string>([
  'VENDOR_OWNER',
  'VENDOR_MANAGER',
  'VENDOR_ACCOUNTANT',
]);

export const PARTNER_FRESH_OPS_ROLES = new Set<string>([
  'VENDOR_OWNER',
  'VENDOR_MANAGER',
  'PRODUCTION_MANAGER',
  'QUALITY_MANAGER',
  'PACKING_STAFF',
  'INVENTORY_MANAGER',
  'CATALOGUE_MANAGER',
  'DELIVERY_STAFF',
]);

const ADMIN_BYPASS_ROLES = new Set<string>([
  'SUPER_ADMIN',
  'ADMIN',
  'COMMUNITY_ADMIN',
  'FINANCE_ADMIN',
]);

const DIRECT_VENDOR_ROLES = new Set<string>(['VENDOR', 'SPORTS_VENDOR']);

export interface VendorAccessSummary {
  /** True for vendor owners, managers, accountants, admins, or standalone non-Fresh vendors. */
  canViewFinance: boolean;
  /** True for Fresh vendor staff / owners / vendors allowed in vendor operations. */
  canAccessPortal: boolean;
  /** True if the user can open Fresh production, QC, packing, or delivery screens. */
  canAccessFreshOps: boolean;
  /** Resolved numeric Fresh/VMS vendor ID when backed by vendor memberships. */
  primaryVendorId: string | undefined;
  activeRoles: string[];
}

export function evaluateVendorAccess(
  userRoles: string[],
  memberships: VendorStaffMembership[],
  fallbackVendorId?: string | number | null,
): VendorAccessSummary {
  const normalizedUserRoles = userRoles.map((r) => String(r ?? '').trim().toUpperCase()).filter(Boolean);
  const activeMemberships = memberships.filter((m) => m.isActive !== false);
  const activeStaffRoles = Array.from(
    new Set(
      activeMemberships
        .map((m) => String(m.vendorRole ?? '').trim().toUpperCase())
        .filter(Boolean),
    ),
  );

  const primaryVendorId =
    activeMemberships[0]?.vendorId != null
      ? String(activeMemberships[0].vendorId)
      : fallbackVendorId != null && String(fallbackVendorId).trim() !== ''
        ? String(fallbackVendorId).trim()
        : undefined;

  if (normalizedUserRoles.some((r) => ADMIN_BYPASS_ROLES.has(r))) {
    return {
      canViewFinance: true,
      canAccessPortal: true,
      canAccessFreshOps: true,
      primaryVendorId,
      activeRoles: activeStaffRoles,
    };
  }

  // When Fresh vendor staff assignments exist, financial screens require an explicit
  // owner, manager, or accountant assignment so packers and delivery staff never see payouts.
  if (activeMemberships.length > 0) {
    const canViewFinance = activeStaffRoles.some((r) => PARTNER_FINANCIAL_STAFF_ROLES.has(r));
    const canAccessFreshOps = activeStaffRoles.some((r) => PARTNER_FRESH_OPS_ROLES.has(r));
    return {
      canViewFinance,
      canAccessPortal: true,
      canAccessFreshOps,
      primaryVendorId,
      activeRoles: activeStaffRoles,
    };
  }

  const hasVendorRole = normalizedUserRoles.some((r) => DIRECT_VENDOR_ROLES.has(r));
  return {
    canViewFinance: hasVendorRole,
    canAccessPortal: hasVendorRole,
    canAccessFreshOps: hasVendorRole,
    primaryVendorId,
    activeRoles: [],
  };
}
