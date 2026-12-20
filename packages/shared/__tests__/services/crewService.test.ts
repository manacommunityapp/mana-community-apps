import api from '@/services/apiClient';
import { crewService } from '@/services/crewService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

describe('crewService', () => {
  it('records entry on the server and returns the roster it sends back', async () => {
    const roster = { agencies: [], workers: [] };
    (api.post as jest.Mock).mockResolvedValue({ data: roster });

    await expect(crewService.punch([4, 5], 'IN')).resolves.toBe(roster);
    expect(api.post).toHaveBeenCalledWith('/gate/crew/punch', { workerIds: [4, 5], direction: 'IN' });
  });

  it('reports a failed roster instead of supplying one', async () => {
    (api.get as jest.Mock).mockRejectedValue(new Error('offline'));

    await expect(crewService.getRoster()).rejects.toThrow('offline');
  });
});
