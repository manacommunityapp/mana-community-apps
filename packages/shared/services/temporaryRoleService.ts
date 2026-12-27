import api from './apiClient';
import { roleLabel } from './roleHistoryService';

/** A role held until a date, on top of the person's own. Days are written 2027-01-31 and both are included. */
export interface TemporaryRole {
  id: number;
  personId: number;
  /** Null in a person's own list, and when the account is gone. */
  personName: string | null;
  role: string;
  from: string;
  until: string;
  /** False while the first day is still to come. */
  started: boolean;
  /** Making it permanent clears the permissions given to this person individually. */
  replacesOwnPermissions: boolean;
  givenBy: string | null;
}

/** A date as the phone sees it, such as 2027-01-31. */
export function toDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** A bare day would be read as midnight in London, which is the day before in some places. */
export function fromDay(day: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T00:00:00` : day);
}

export function dayLabel(day: string): string {
  const date = fromDay(day);
  return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

/** "Gardener until 31 Jan 2027", or both days when it has yet to start. */
export function heldLabel(held: Pick<TemporaryRole, 'role' | 'from' | 'until' | 'started'>): string {
  return `${roleLabel(held.role)} ${held.started ? '' : `from ${dayLabel(held.from)} `}until ${dayLabel(held.until)}`;
}

/** The server refuses these too. They come from a sign-up of their own, or run the society. */
const NEVER_TEMPORARY = new Set(['USER', 'MEMBER', 'RESIDENT', 'OWNER', 'TENANT', 'VENDOR', 'ADMIN', 'SOCIETY_ADMIN', 'COMMUNITY_ADMIN', 'SUPER_ADMIN']);

export function canBeTemporary(role: string): boolean {
  return !NEVER_TEMPORARY.has(role);
}

export const temporaryRoleService = {
  /** The signed-in person's own. */
  async getMine(): Promise<TemporaryRole[]> {
    return (await api.get<TemporaryRole[]>('/temporary-roles/mine')).data;
  },
  /** For administrators: those that apply now or will later, soonest to end first. */
  async getInSociety(): Promise<TemporaryRole[]> {
    return (await api.get<TemporaryRole[]>('/temporary-roles')).data;
  },
  async give(personId: number, role: string, from: string | null, until: string): Promise<void> {
    await api.post('/temporary-roles', { personId, role, from, until });
  },
  async changeEnd(id: number, until: string): Promise<void> {
    await api.put(`/temporary-roles/${id}`, { until });
  },
  async end(id: number): Promise<void> {
    await api.post(`/temporary-roles/${id}/end`, {});
  },
  async makePermanent(id: number): Promise<void> {
    await api.post(`/temporary-roles/${id}/permanent`, {});
  },
};
