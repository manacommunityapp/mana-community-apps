import api from './apiClient';

export type PunchDirection = 'IN' | 'OUT';

export interface CrewAgency {
  id: number;
  agencyName: string;
  maxHeadcountQuota: number | null;
  activeHeadcount: number;
}

export interface CrewWorker {
  id: number;
  agencyId: number;
  workerCode: string;
  fullName: string;
  category: string | null;
  shiftName: string | null;
  onDuty: boolean;
  lastPunchTime: string | null;
}

export interface CrewRoster {
  agencies: CrewAgency[];
  workers: CrewWorker[];
}

export const crewService = {
  async getRoster(): Promise<CrewRoster> {
    const res = await api.get<CrewRoster>('/gate/crew');
    return res.data;
  },

  async punch(workerIds: number[], direction: PunchDirection): Promise<CrewRoster> {
    const res = await api.post<CrewRoster>('/gate/crew/punch', { workerIds, direction });
    return res.data;
  },
};
