import api from './apiClient';

export interface ChildExit {
  requestId: number;
  guardianId: number;
  childName: string;
  flatNumber?: string | null;
  towerName?: string | null;
  gateId?: string | null;
  guardOnDuty?: string | null;
  exitType: string;
  status: string;
  companionName?: string | null;
  companionRelation?: string | null;
  companionPhone?: string | null;
  requestedAt?: string | null;
  canApprove: boolean;
  approvedByName?: string | null;
}

/** A guardian answers when the gate asks to let a child out. */
export const childExitService = {
  async myExits(): Promise<ChildExit[]> {
    const res = await api.get<ChildExit[]>('/child-security/guardian/exits');
    return Array.isArray(res.data) ? res.data : [];
  },

  async respond(exit: Pick<ChildExit, 'requestId' | 'guardianId'>, approved: boolean): Promise<void> {
    await api.post(`/child-security/exit/${exit.requestId}/respond`, null, {
      params: { guardianId: exit.guardianId, approved },
    });
  },
};
