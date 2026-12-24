import api from '@/services/apiClient';
import { openHandoverItems, shiftHandoverService, type HandoverItem } from '@/services/shiftHandoverService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const patch = api.patch as jest.Mock;

const item = (id: number, resolvedBefore: boolean): HandoverItem => ({
  id, resolvedBefore, category: 'VISITOR', description: `item ${id}`, priority: 'MEDIUM',
});

describe('accepting a shift handover', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks the guard to confirm only the unresolved items', () => {
    expect(openHandoverItems({ items: [item(1, false), item(2, true), item(3, false)] }).map((i) => i.id)).toEqual([1, 3]);
    expect(openHandoverItems({ items: [] })).toEqual([]);
  });

  it('sends the confirmed item ids, which the server requires', async () => {
    patch.mockResolvedValue({ data: { id: 7, status: 'ACKNOWLEDGED', items: [] } });
    await shiftHandoverService.acknowledgeHandover(7, [1, 3]);
    expect(patch).toHaveBeenCalledWith('/guard/handovers/7/acknowledge', { acknowledgedOpenItemIds: [1, 3] });
  });

  it('sends an empty list when nothing was open', async () => {
    patch.mockResolvedValue({ data: { id: 8, status: 'ACKNOWLEDGED', items: [] } });
    await shiftHandoverService.acknowledgeHandover(8, []);
    expect(patch).toHaveBeenCalledWith('/guard/handovers/8/acknowledge', { acknowledgedOpenItemIds: [] });
  });

  it('shows the server reason when an item was added meanwhile', async () => {
    patch.mockRejectedValue({ response: { data: { message: 'Cannot complete shift handover without acknowledging open items: VISITOR: item 4' } } });
    await expect(shiftHandoverService.acknowledgeHandover(7, [1])).rejects.toThrow('item 4');
  });
});
