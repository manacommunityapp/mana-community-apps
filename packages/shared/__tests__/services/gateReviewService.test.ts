import api from '@/services/apiClient';
import { gateReviewService, reviewReason } from '@/services/gateReviewService';

jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

describe('gate reviews', () => {
  it.each([
    ['DEVICE_REVOKED_OR_SUSPENDED', 'blocked tablet'],
    ['PASS_REJECTED_WHILE_OFFLINE', 'the pass had been rejected'],
    ['DIGITAL_PASS_REVOKED_WHILE_OFFLINE', 'the pass had been revoked'],
    ['CHECKOUT_CONFLICT_STATUS_APPROVED', 'not recorded as being inside'],
    ['SOMETHING_NEW', 'SOMETHING_NEW'],
    [null, 'did not match our records'],
  ])('explains %s in plain words', (code, words) => {
    expect(reviewReason(code)).toContain(words);
  });

  it('sends the note with the review, and reports a failure', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline'));
    await gateReviewService.markReviewed(4, 'Spoke to guard');
    expect(api.post).toHaveBeenCalledWith('/v1/sync/gate/anomalies/4/resolve', { note: 'Spoke to guard' });
    await expect(gateReviewService.markReviewed(4, '')).rejects.toThrow();
  });
});
