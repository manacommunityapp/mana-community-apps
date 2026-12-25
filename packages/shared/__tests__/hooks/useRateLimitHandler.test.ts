jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  ApiError: class MockApiError extends Error {
    correlationId?: string;
    statusCode?: number;
    constructor(message: string, correlationId?: string, statusCode?: number) {
      super(message);
      this.name = 'ApiError';
      this.correlationId = correlationId;
      this.statusCode = statusCode;
    }
  },
}));

import { ApiError } from '@/services/apiClient';
import { parseRateLimitError } from '@/hooks/useRateLimitHandler';

describe('parseRateLimitError', () => {
  it('parses raw Axios HTTP 429 error payload (retryAfterSeconds + type)', () => {
    const axiosErr = {
      isAxiosError: true,
      response: {
        status: 429,
        data: { message: 'Too many attempts', retryAfterSeconds: 45, type: 'LOGIN' },
      },
    };
    expect(parseRateLimitError(axiosErr)).toEqual({
      isLimited: true,
      secondsRemaining: 45,
      type: 'LOGIN',
    });
  });

  it('falls back to Retry-After HTTP header when body omits retryAfterSeconds', () => {
    const axiosErr = {
      response: {
        status: 429,
        headers: { 'retry-after': '30' },
        data: { message: 'Slow down' },
      },
    };
    expect(parseRateLimitError(axiosErr)).toEqual({
      isLimited: true,
      secondsRemaining: 30,
      type: 'REQUEST',
    });
  });

  it('parses ApiError 429 with attached responseBody and unwraps envelope data', () => {
    const err = new ApiError('Too many requests', 'cid-1', 429) as ApiError & { responseBody?: unknown };
    err.responseBody = { success: false, data: { retryAfterSeconds: 18, type: 'OTP' } };
    expect(parseRateLimitError(err)).toEqual({
      isLimited: true,
      secondsRemaining: 18,
      type: 'OTP',
    });
  });

  it('defaults to 60s and REQUEST when no retry hint is present on 429', () => {
    expect(parseRateLimitError({ response: { status: 429, data: {} } })).toEqual({
      isLimited: true,
      secondsRemaining: 60,
      type: 'REQUEST',
    });
  });

  it('returns null for non-429 errors', () => {
    expect(parseRateLimitError({ response: { status: 401, data: { message: 'Unauthorized' } } })).toBeNull();
    expect(parseRateLimitError(new ApiError('Server error', undefined, 500))).toBeNull();
    expect(parseRateLimitError(new Error('Network error'))).toBeNull();
  });
});
