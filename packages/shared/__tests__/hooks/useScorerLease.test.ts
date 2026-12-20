import { classifyScorerLeaseError, isScorerLeaseReady } from '@/hooks/useScorerLease';
import api from '@/services/apiClient';
import { sportsService } from '@/services/sportsService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('useScorerLease strict enforcement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('classifies 409/423 responses as lease conflicts and preserves holder metadata', () => {
    const res = classifyScorerLeaseError({
      response: {
        status: 409,
        data: {
          holderName: 'Umpire Two',
          message: 'Match scoring lease is currently held by another scorer',
        },
      },
    });

    expect(res.status).toBe('conflict');
    expect(res.holder).toBe('Umpire Two');
    expect(res.message).toContain('another scorer');
  });

  it('fails closed on 404/405/501/network errors instead of allowing unleased scoring', () => {
    for (const err of [
      { response: { status: 404 } },
      { response: { status: 405 } },
      { response: { status: 501 } },
      { statusCode: 503, message: 'Service Unavailable' },
      new Error('Network Error'),
    ]) {
      const classified = classifyScorerLeaseError(err);
      expect(classified.status).toBe('unavailable');
      expect(classified.message.length).toBeGreaterThan(0);
      expect(isScorerLeaseReady(classified.status, undefined)).toBe(false);
    }
  });

  it('requires both active lease status and a fencing token to unlock scoring', () => {
    expect(isScorerLeaseReady('idle', undefined)).toBe(false);
    expect(isScorerLeaseReady('claiming', undefined)).toBe(false);
    expect(isScorerLeaseReady('conflict', 4)).toBe(false);
    expect(isScorerLeaseReady('unavailable', undefined)).toBe(false);
    expect(isScorerLeaseReady('active', undefined)).toBe(false);
    expect(isScorerLeaseReady('active', 1)).toBe(true);
  });

  it('forwards expectedVersion and fencingToken on undo and period scoring mutations', async () => {
    const postMock = api.post as jest.Mock;
    postMock.mockResolvedValue({ data: { ok: true } });

    await sportsService.undoCricketBall(42, 2, { expectedVersion: 7, fencingToken: 3 });
    expect(postMock).toHaveBeenCalledWith('/tournament/match/42/undo', null, {
      params: { inningsNumber: 2, expectedVersion: 7, fencingToken: 3 },
    });

    await sportsService.undoGenericScore(42, { expectedVersion: 8, fencingToken: 4 });
    expect(postMock).toHaveBeenCalledWith('/tournament/match/generic/42/undo', null, {
      params: { expectedVersion: 8, fencingToken: 4 },
    });

    await sportsService.completeGenericPeriod(42, 1, { expectedVersion: 9, fencingToken: 5 });
    expect(postMock).toHaveBeenCalledWith('/tournament/match/generic/42/period/1/complete', null, {
      params: { expectedVersion: 9, fencingToken: 5 },
    });

    await sportsService.recordPeriodScore(42, 1, 21, 19, { expectedVersion: 10, fencingToken: 6 });
    expect(postMock).toHaveBeenCalledWith('/tournament/match/generic/42/period/1/score', {
      scoreA: 21,
      scoreB: 19,
      expectedVersion: 10,
      fencingToken: 6,
    });
  });
});
