import api from '@/services/apiClient';
import { canBeTemporary, dayLabel, fromDay, heldLabel, temporaryRoleService, toDay } from '@/services/temporaryRoleService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));

describe('temporary roles', () => {
  it('uses the server addresses', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    await temporaryRoleService.getInSociety();
    expect(api.get).toHaveBeenLastCalledWith('/temporary-roles');
    await temporaryRoleService.getMine();
    expect(api.get).toHaveBeenLastCalledWith('/temporary-roles/mine');
    await temporaryRoleService.give(4, 'GARDENER', null, '2027-01-31');
    expect(api.post).toHaveBeenLastCalledWith('/temporary-roles', { personId: 4, role: 'GARDENER', from: null, until: '2027-01-31' });
    await temporaryRoleService.changeEnd(7, '2027-02-28');
    expect(api.put).toHaveBeenLastCalledWith('/temporary-roles/7', { until: '2027-02-28' });
    await temporaryRoleService.end(7);
    expect(api.post).toHaveBeenLastCalledWith('/temporary-roles/7/end', {});
    await temporaryRoleService.makePermanent(7);
    expect(api.post).toHaveBeenLastCalledWith('/temporary-roles/7/permanent', {});
  });

  it('keeps a day the same day wherever the phone is', () => {
    expect(toDay(fromDay('2027-01-31'))).toBe('2027-01-31');
    expect(dayLabel('2027-01-31')).toBe('31 Jan 2027');
  });

  it('says how long a role is held', () => {
    const held = { role: 'SPORTS_ADMIN', from: '2027-01-05', until: '2027-01-31', started: true };
    expect(heldLabel(held)).toBe('Sports admin until 31 Jan 2027');
    expect(heldLabel({ ...held, started: false })).toBe('Sports admin from 5 Jan 2027 until 31 Jan 2027');
  });

  it('leaves out roles that run the society', () => {
    expect(canBeTemporary('TREASURER')).toBe(true);
    expect(canBeTemporary('COMMUNITY_ADMIN')).toBe(false);
  });
});
