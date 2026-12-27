import api from './apiClient';

export type RoleChangeKind =
  | 'ROLE_CREATED' | 'ROLE_DELETED' | 'PERMISSIONS_CHANGED' | 'PERMISSIONS_RESET'
  | 'PERSON_ROLES_CHANGED' | 'PERSON_PERMISSIONS_CHANGED'
  | 'TEMPORARY_ROLE_GIVEN' | 'TEMPORARY_ROLE_CHANGED' | 'TEMPORARY_ROLE_ENDED' | 'TEMPORARY_ROLE_EXPIRED';

export interface RoleChange {
  id: number;
  kind: RoleChangeKind;
  role: string | null;
  personName: string | null;
  added: string[];
  removed: string[];
  /** The last day of a temporary role. */
  until?: string | null;
  /** Null when nobody was signed in, or the account is gone. */
  changedBy: string | null;
  changedAt: string;
}

export interface RoleChangePage {
  content: RoleChange[];
  page: number;
  totalPages: number;
}

/** SPORTS_ADMIN reads as "Sports admin". */
export function roleLabel(name: string): string {
  const words = name.replace(/[_\s]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function changeTitle(change: RoleChange): string {
  const role = change.role ? roleLabel(change.role) : 'Role';
  const person = change.personName ?? 'Someone who has left';
  const lastDay = change.until ? new Date(`${change.until}T00:00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : 'a date';
  switch (change.kind) {
    case 'ROLE_CREATED': return `${role}: created`;
    case 'ROLE_DELETED': return `${role}: deleted`;
    case 'PERMISSIONS_CHANGED': return `${role}: permissions changed`;
    case 'PERMISSIONS_RESET': return `${role}: went back to the standard settings`;
    case 'PERSON_ROLES_CHANGED': return `${person}: roles changed`;
    case 'PERSON_PERMISSIONS_CHANGED': return `${person}: own permissions changed`;
    case 'TEMPORARY_ROLE_GIVEN': return `${person}: ${role} until ${lastDay}`;
    case 'TEMPORARY_ROLE_CHANGED': return `${person}: ${role} now until ${lastDay}`;
    case 'TEMPORARY_ROLE_ENDED': return `${person}: ${role} ended early`;
    case 'TEMPORARY_ROLE_EXPIRED': return `${person}: ${role} ended after its last day`;
    // A kind the server gained after this version of the app was installed.
    default: return `${change.personName ?? role}: changed`;
  }
}

/** Role names in words; permission names are words already. */
export function changedNames(change: RoleChange, which: 'added' | 'removed'): string {
  const names = change[which];
  return (change.kind === 'PERSON_ROLES_CHANGED' ? names.map(roleLabel) : names).join(', ');
}

/** Newest first; the first page is 0. The server returns the caller's own society's history. */
export async function getRoleHistory(page: number): Promise<RoleChangePage> {
  const res = await api.get<RoleChangePage>('/roles/history', { params: { page, size: 25 } });
  return res.data;
}
