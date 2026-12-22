jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'community' } } } }));
jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

import {
  ADMIN_PORTAL_ROLES,
  HRM_MANAGEMENT_ROUTES,
  OPS_ATTENDANCE_ROLES,
  OPS_CONTROL_ROLES,
  OPS_SELF_SERVICE_ROUTES,
  STAFF_SELF_SERVICE_ROLES,
} from '@/constants/permissions';
import { getPortalForRole } from '@/hooks/useRoleSwitcher';

describe('portal and self-service separation', () => {
  it('excludes STAFF and CASHIER from ADMIN_PORTAL_ROLES while allowing employee self-service', () => {
    expect(ADMIN_PORTAL_ROLES.has('STAFF')).toBe(false);
    expect(ADMIN_PORTAL_ROLES.has('CASHIER')).toBe(false);
    expect(ADMIN_PORTAL_ROLES.has('COMMUNITY_ADMIN')).toBe(true);

    expect(STAFF_SELF_SERVICE_ROLES.has('STAFF')).toBe(true);
    expect(STAFF_SELF_SERVICE_ROLES.has('CASHIER')).toBe(true);
  });

  it('routes STAFF and CASHIER to HR self-service instead of admin console', () => {
    expect(getPortalForRole('STAFF')?.route).toBe('/hrm/attendance');
    expect(getPortalForRole('CASHIER')?.route).toBe('/hrm/profile');
  });

  it('keeps resident self-service routes separate from ops and HR control routes', () => {
    expect([...OPS_SELF_SERVICE_ROUTES]).toEqual(['parcels', 'passes', 'move-request']);
    expect(OPS_CONTROL_ROLES.has('STAFF')).toBe(false);
    expect(OPS_ATTENDANCE_ROLES.has('STAFF')).toBe(true);
    expect(HRM_MANAGEMENT_ROUTES.has('approvals')).toBe(true);
    expect(HRM_MANAGEMENT_ROUTES.has('punch')).toBe(false);
    expect(HRM_MANAGEMENT_ROUTES.has('payslips')).toBe(false);
  });
});
