import { evaluateVendorAccess } from '@/utils/vendorAccess';

describe('evaluateVendorAccess (Partner payout and capability isolation)', () => {
  it('blocks PACKING_STAFF and DELIVERY_STAFF from finance tabs, settlements, and Khata even with vendor access', () => {
    const packer = evaluateVendorAccess(
      ['VENDOR'],
      [{ id: 1, vendorId: 42, userId: 7, vendorRole: 'PACKING_STAFF', isActive: true }],
    );
    expect(packer.canAccessPortal).toBe(true);
    expect(packer.canAccessFreshOps).toBe(true);
    expect(packer.canViewFinance).toBe(false);
    expect(packer.primaryVendorId).toBe('42');

    const driver = evaluateVendorAccess(
      ['USER'],
      [{ id: 2, vendorId: 42, userId: 8, vendorRole: 'DELIVERY_STAFF', isActive: true }],
    );
    expect(driver.canAccessPortal).toBe(true);
    expect(driver.canAccessFreshOps).toBe(true);
    expect(driver.canViewFinance).toBe(false);
    expect(driver.primaryVendorId).toBe('42');
  });

  it('allows VENDOR_OWNER, VENDOR_MANAGER, and VENDOR_ACCOUNTANT to view payouts and settlements', () => {
    for (const role of ['VENDOR_OWNER', 'VENDOR_MANAGER', 'VENDOR_ACCOUNTANT'] as const) {
      const access = evaluateVendorAccess(
        ['USER'],
        [{ id: 3, vendorId: 55, userId: 9, vendorRole: role, isActive: true }],
      );
      expect(access.canAccessPortal).toBe(true);
      expect(access.canViewFinance).toBe(true);
      expect(access.primaryVendorId).toBe('55');
    }
  });

  it('keeps standalone non-Fresh vendors and society admins authorized without hardcoded v1 fallback', () => {
    const standalone = evaluateVendorAccess(['VENDOR'], []);
    expect(standalone.canAccessPortal).toBe(true);
    expect(standalone.canViewFinance).toBe(true);
    expect(standalone.primaryVendorId).toBeUndefined();

    const admin = evaluateVendorAccess(
      ['COMMUNITY_ADMIN'],
      [{ id: 4, vendorId: 99, userId: 1, vendorRole: 'PACKING_STAFF', isActive: true }],
    );
    expect(admin.canViewFinance).toBe(true);
    expect(admin.primaryVendorId).toBe('99');
  });
});
