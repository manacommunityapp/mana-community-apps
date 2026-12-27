import api from './apiClient';

export type AccessRequestStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'WITHDRAWN';

export interface AccessRequest {
  id: number;
  role: string;
  reason: string;
  status: AccessRequestStatus;
  /** The last day it is wanted, or was given, for. Null means without an end date. */
  until?: string | null;
  askedAt: string;
  /** Null in a person's own list, and when the account is gone. */
  personName: string | null;
  currentRoles: string[];
  /** Approving without an end date clears the permissions given to this person individually. */
  replacesOwnPermissions: boolean;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

export interface AccessRequestPage {
  content: AccessRequest[];
  page: number;
  totalPages: number;
}

export const REQUEST_STATUS: Record<AccessRequestStatus, { label: string; color: string }> = {
  PENDING: { label: 'Waiting for a decision', color: '#B45309' },
  APPROVED: { label: 'Approved', color: '#047857' },
  DECLINED: { label: 'Declined', color: '#B91C1C' },
  WITHDRAWN: { label: 'Withdrawn', color: '#475569' },
};

/** What the server said went wrong, in its own words. */
export function requestError(error: unknown): string {
  const failed = error as { response?: { data?: { message?: string } }; message?: string } | null;
  return failed?.response?.data?.message || failed?.message || 'Something went wrong. Please try again.';
}

/** The screen for a notice about a role or an access request, or null when the notice is about something else. */
export function accessNoticeRoute(actionUrl: unknown): '/profile/my-access' | '/admin/access-requests' | '/admin/temporary-roles' | '/admin/access-reviews' | null {
  if (actionUrl === '/my-access') return '/profile/my-access';
  if (actionUrl === '/admin/access-roles?show=requests') return '/admin/access-requests';
  if (actionUrl === '/admin/access-roles?show=people') return '/admin/temporary-roles';
  if (actionUrl === '/admin/access-roles?show=reviews') return '/admin/access-reviews';
  return null;
}

export const accessRequestService = {
  /** The roles the signed-in person could ask for now. */
  async getRoles(): Promise<string[]> {
    return (await api.get<string[]>('/access-requests/roles')).data;
  },
  async getMine(): Promise<AccessRequest[]> {
    return (await api.get<AccessRequest[]>('/access-requests/mine')).data;
  },
  /** @param until the last day it is needed, or null for good */
  async ask(role: string, reason: string, until: string | null): Promise<void> {
    await api.post('/access-requests', { role, reason, until });
  },
  async withdraw(id: number): Promise<void> {
    await api.post(`/access-requests/${id}/withdraw`, {});
  },
  /** For administrators: open requests first, the first page is 0. */
  async getInSociety(page: number): Promise<AccessRequestPage> {
    return (await api.get<AccessRequestPage>('/access-requests', { params: { open: false, page, size: 25 } })).data;
  },
  /** @param until the last day to give the role for, or null for good */
  async approve(id: number, note: string, until: string | null): Promise<void> {
    await api.post(`/access-requests/${id}/approve`, { note, until, permanent: until === null });
  },
  async decline(id: number, note: string): Promise<void> {
    await api.post(`/access-requests/${id}/decline`, { note });
  },
};
