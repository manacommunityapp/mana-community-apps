import { Alert } from 'react-native';
import { t } from '@/utils/i18n';

type ErrorLike = {
  message?: unknown;
  response?: {
    data?: {
      message?: unknown;
      error?: unknown;
      fieldErrors?: Array<{ message?: unknown }>;
    };
  };
};

/** Extract a concise human-readable error message from an API, Axios, or JS error. */
export function getErrorMessage(error: unknown, fallback: string = t('common.notSaved')): string {
  const err = error as ErrorLike | null | undefined;
  const data = err?.response?.data;
  const candidates = [
    data?.message,
    data?.fieldErrors?.[0]?.message,
    data?.error,
    error instanceof Error ? error.message : err?.message,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return fallback;
}

/**
 * Default for a save that fails on a screen with no error handling of its own, so it is never silent.
 * Screens that set `onError` on the mutation keep their own message.
 */
export function reportUnhandledMutation(
  error: unknown,
  _variables: unknown,
  _context: unknown,
  mutation: { options: { onError?: unknown } },
) {
  if (mutation.options.onError) return;
  Alert.alert(t('common.error'), getErrorMessage(error));
}
