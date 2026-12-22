import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { workforceAccessService } from '@/services/workforceAccessService';
import { evaluateVendorAccess, type VendorAccessSummary, type VendorStaffMembership } from '@/utils/vendorAccess';

export interface UseVendorAccessResult extends VendorAccessSummary {
  memberships: VendorStaffMembership[];
  isLoading: boolean;
}

export function useVendorAccess(): UseVendorAccessResult {
  const { user, roles, isLoading: authLoading } = useAuth();
  const userId = user?.id;

  const { data: memberships = [], isLoading: queryLoading } = useQuery({
    queryKey: ['vendor-access-memberships', userId],
    queryFn: () =>
      workforceAccessService
        .getMyAccess()
        .then((res) => res.freshVendorMemberships)
        .catch(() => [] as VendorStaffMembership[]),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  const summary = useMemo(
    () => evaluateVendorAccess(roles, memberships, (user as { vendorId?: string | number } | null)?.vendorId),
    [roles, memberships, user],
  );

  return {
    ...summary,
    memberships,
    isLoading: authLoading || (Boolean(userId) && queryLoading),
  };
}
