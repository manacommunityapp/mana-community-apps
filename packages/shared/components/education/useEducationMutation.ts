import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

/**
 * Shared mutation hook for Education ERP panels that shows completion feedback
 * and invalidates cached education queries.
 */
export function useEducationMutation<TArg = void>(
  fn: (arg: TArg) => Promise<any>,
  ok: string | ((res: any) => string),
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (res) => {
      const msg = typeof ok === 'function' ? ok(res) : ok;
      Alert.alert('Done', msg);
      await qc.invalidateQueries({ queryKey: ['education'] });
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
}
