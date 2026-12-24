import api from './apiClient';

export interface JoinRequestView {
  id: number;
  communityId: number;
  communityName: string | null;
  userId: number;
  userName: string | null;
  flatNo: string | null;
  block: string | null;
  note: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
  reason: string | null;
  createdAt: string;
}

const msg = (e: any, fallback: string) => new Error(e?.response?.data?.message || fallback);

/** Joining a society by its invite code waits for that society's admin to approve. */
export const communityJoinService = {
  async request(body: { inviteCode: string; flatNo: string; block?: string; note?: string }): Promise<JoinRequestView> {
    try {
      const res = await api.post<JoinRequestView>('/communities/join', {
        inviteCode: body.inviteCode.trim().toUpperCase(),
        flatNo: body.flatNo.trim(),
        block: body.block?.trim() || undefined,
        note: body.note?.trim() || undefined,
      });
      return res.data;
    } catch (e) {
      throw msg(e, 'Your request was not sent.');
    }
  },
  async mine(): Promise<JoinRequestView[]> {
    const res = await api.get<JoinRequestView[]>('/communities/join-requests/mine');
    return Array.isArray(res.data) ? res.data : [];
  },
  async withdraw(id: number): Promise<void> {
    await api.post(`/communities/join-requests/${id}/withdraw`);
  },
  // Society admin
  async pending(): Promise<JoinRequestView[]> {
    const res = await api.get<JoinRequestView[]>('/admin/join-requests');
    return Array.isArray(res.data) ? res.data : [];
  },
  async approve(id: number): Promise<JoinRequestView> {
    try {
      const res = await api.post<JoinRequestView>(`/admin/join-requests/${id}/approve`);
      return res.data;
    } catch (e) {
      throw msg(e, 'Not approved.');
    }
  },
  async reject(id: number, reason: string): Promise<JoinRequestView> {
    try {
      const res = await api.post<JoinRequestView>(`/admin/join-requests/${id}/reject`, { reason });
      return res.data;
    } catch (e) {
      throw msg(e, 'Not rejected.');
    }
  },
};
