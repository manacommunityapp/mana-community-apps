import { apiClient } from './apiClient';
import type { VendorStaffMembership } from '@/utils/vendorAccess';

export interface WorkforceAccessResponse {
  userId: number;
  hasDriverProfile: boolean;
  hasTechnicianProfile: boolean;
  hasDoctorProfile: boolean;
  freshVendorMemberships: VendorStaffMembership[];
  derivedCapabilities: string[];
}

export const workforceAccessService = {
  async getMyAccess(): Promise<WorkforceAccessResponse> {
    const res = await apiClient.get<WorkforceAccessResponse>('/v1/workforce/access/me');
    return {
      userId: Number(res.data?.userId ?? 0),
      hasDriverProfile: Boolean(res.data?.hasDriverProfile),
      hasTechnicianProfile: Boolean(res.data?.hasTechnicianProfile),
      hasDoctorProfile: Boolean(res.data?.hasDoctorProfile),
      freshVendorMemberships: Array.isArray(res.data?.freshVendorMemberships)
        ? res.data.freshVendorMemberships
        : [],
      derivedCapabilities: Array.isArray(res.data?.derivedCapabilities)
        ? res.data.derivedCapabilities
        : [],
    };
  },
};
