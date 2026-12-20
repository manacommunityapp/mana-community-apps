import api from './apiClient';
import type { CrossSocietyStaffProfile, StaffGateScanResult } from '@/types/dailyHelp';

export const dailyHelpService = {
  async getCrossSocietyProfile(staffUuid: string): Promise<CrossSocietyStaffProfile> {
    const res = await api.get<CrossSocietyStaffProfile>(`/daily-help/workers/${staffUuid}/profile`);
    return res.data;
  },

  async recordGateEntry(communityId: number, staffUuid: string, gateName: string): Promise<StaffGateScanResult> {
    const res = await api.post<StaffGateScanResult>('/daily-help/gate/entry', {
      communityId,
      staffUuid,
      gateName,
    });
    return res.data;
  },

  async recordGateExit(communityId: number, staffUuid: string, gateName: string): Promise<StaffGateScanResult> {
    const res = await api.post<StaffGateScanResult>('/daily-help/gate/exit', {
      communityId,
      staffUuid,
      gateName,
    });
    return res.data;
  },
};
