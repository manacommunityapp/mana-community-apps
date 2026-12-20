import { Alert } from 'react-native';
import { t } from '@/utils/i18n';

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
  const reason = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
  Alert.alert(t('common.error'), reason || t('common.notSaved'));
}
