import api from '@/services/apiClient';
import { accessReviewService, reviewedLabel, reviewResult, toDecide } from '@/services/accessReviewService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));

describe('access reviews', () => {
  it('uses the server addresses', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    await accessReviewService.getOverview();
    expect(api.get).toHaveBeenLastCalledWith('/access-reviews');
    await accessReviewService.getItems(5);
    expect(api.get).toHaveBeenLastCalledWith('/access-reviews/5/items');
    await accessReviewService.start('2027-01-31');
    expect(api.post).toHaveBeenLastCalledWith('/access-reviews', { dueOn: '2027-01-31' });
    await accessReviewService.schedule(null);
    expect(api.put).toHaveBeenLastCalledWith('/access-reviews/schedule', { everyMonths: null });
    await accessReviewService.decide(5, 8, false);
    expect(api.post).toHaveBeenLastCalledWith('/access-reviews/5/decisions', { items: [8], keep: false });
    await accessReviewService.finish(5);
    expect(api.post).toHaveBeenLastCalledWith('/access-reviews/5/finish', {});
  });

  it('says what is decided and what is left', () => {
    expect(reviewedLabel({ role: 'SPORTS_ADMIN' })).toBe('Sports admin');
    expect(reviewedLabel({ role: null })).toBe('Individual permissions');
    expect(reviewResult({ kept: 3, removed: 1, open: 2 })).toBe('3 kept, 1 removed, 2 not decided and left as they were');
    expect(toDecide({ decision: null, held: true })).toBe(true);
    expect(toDecide({ decision: null, held: false })).toBe(false);
    expect(toDecide({ decision: 'KEEP', held: true })).toBe(false);
  });
});
