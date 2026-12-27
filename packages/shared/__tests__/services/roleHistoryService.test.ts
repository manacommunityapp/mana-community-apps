import api from '@/services/apiClient';
import { changedNames, changeTitle, getRoleHistory, type RoleChange } from '@/services/roleHistoryService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn() } }));

const change: RoleChange = {
  id: 1, kind: 'PERSON_ROLES_CHANGED', role: null, personName: 'Ravi Kumar',
  added: ['SPORTS_ADMIN', 'TREASURER'], removed: [], changedBy: 'Asha Rao', changedAt: '2026-12-27T10:00:00',
};

describe('role history', () => {
  it('asks the server for one page', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { content: [change], page: 1, totalPages: 2 } });
    expect((await getRoleHistory(1)).content).toEqual([change]);
    expect(api.get).toHaveBeenCalledWith('/roles/history', { params: { page: 1, size: 25 } });
  });

  it('puts a change into words', () => {
    expect(changeTitle(change)).toBe('Ravi Kumar: roles changed');
    expect(changedNames(change, 'added')).toBe('Sports admin, Treasurer');
    expect(changeTitle({ ...change, personName: null })).toBe('Someone who has left: roles changed');
    expect(changeTitle({ ...change, kind: 'PERMISSIONS_CHANGED', role: 'POOL_ATTENDANT' })).toBe('Pool attendant: permissions changed');
    const temporary = { ...change, role: 'TREASURER', until: '2027-01-31' };
    expect(changeTitle({ ...temporary, kind: 'TEMPORARY_ROLE_GIVEN' })).toMatch(/^Ravi Kumar: Treasurer until 31 Jan 2027$/);
    expect(changeTitle({ ...temporary, kind: 'TEMPORARY_ROLE_EXPIRED' })).toBe('Ravi Kumar: Treasurer ended after its last day');
    expect(changeTitle({ ...change, kind: 'SOMETHING_NEW' as never })).toBe('Ravi Kumar: changed');
    expect(changedNames({ ...change, kind: 'PERMISSIONS_CHANGED', added: ['View Feed'] }, 'added')).toBe('View Feed');
  });
});
