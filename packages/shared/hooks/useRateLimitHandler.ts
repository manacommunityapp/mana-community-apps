import { useState, useEffect, useCallback } from 'react';
import { ApiError } from '@/services/apiClient';

interface RateLimitState {
  isLimited: boolean;
  secondsRemaining: number;
  type: string;
}

function extractRateLimitBody(error: any): Record<string, any> | undefined {
  const candidates = [error?.responseBody, error?.response?.data];
  for (const body of candidates) {
    if (body && typeof body === 'object') {
      if (body.data && typeof body.data === 'object' && ('retryAfterSeconds' in body.data || 'type' in body.data)) {
        return body.data;
      }
      return body;
    }
  }
  return undefined;
}

function extractRetryAfter(error: any): number | undefined {
  try {
    const body = extractRateLimitBody(error);
    const fromBody = Number(body?.retryAfterSeconds);
    if (Number.isFinite(fromBody) && fromBody > 0) return Math.ceil(fromBody);

    const headers = error?.response?.headers;
    const rawHeader = headers?.['retry-after'] ?? headers?.['Retry-After'] ?? headers?.get?.('retry-after');
    const fromHeader = Number(rawHeader);
    if (Number.isFinite(fromHeader) && fromHeader > 0) return Math.ceil(fromHeader);
  } catch {}
  return undefined;
}

function extractType(error: any): string | undefined {
  try {
    const body = extractRateLimitBody(error);
    return typeof body?.type === 'string' && body.type.trim() ? body.type : undefined;
  } catch {}
  return undefined;
}

/** Parses an HTTP 429 error from either `ApiError` or a raw Axios error. */
export function parseRateLimitError(error: unknown): RateLimitState | null {
  const err = error as any;
  const status = error instanceof ApiError ? error.statusCode : (err?.statusCode ?? err?.response?.status);
  if (status !== 429) return null;
  return {
    isLimited: true,
    secondsRemaining: extractRetryAfter(err) ?? 60,
    type: extractType(err) ?? 'REQUEST',
  };
}

export function useRateLimitHandler() {
  const [rateLimitState, setRateLimitState] = useState<RateLimitState | null>(null);

  useEffect(() => {
    if (!rateLimitState?.isLimited || rateLimitState.secondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setRateLimitState(prev =>
        prev && prev.secondsRemaining > 1
          ? { ...prev, secondsRemaining: prev.secondsRemaining - 1 }
          : null,
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitState?.isLimited]);

  const handleError = useCallback((error: unknown): boolean => {
    const parsed = parseRateLimitError(error);
    if (!parsed) return false;
    setRateLimitState(parsed);
    return true;
  }, []);

  return {
    rateLimitState,
    handleError,
    isLimited: !!rateLimitState?.isLimited,
  };
}
