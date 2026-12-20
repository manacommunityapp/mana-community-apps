import React, { useCallback, useSyncExternalStore } from 'react';
import { notifyManager, useQueryClient, type Query } from '@tanstack/react-query';
import { LoadFailed } from './LoadFailed';

/**
 * For a screen whose lists would otherwise look empty when loading failed. Give it the first part of each
 * query key the screen uses; it appears only while one of those queries has failed with nothing to show.
 */
export function ScreenLoadError({ keys }: { keys: string[] }) {
  const client = useQueryClient();
  const failed = (query: Query) =>
    keys.includes(String(query.queryKey[0])) &&
    query.state.status === 'error' &&
    query.state.data === undefined &&
    query.getObserversCount() > 0;

  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)),
    [client],
  );
  const visible = useSyncExternalStore(subscribe, () => client.getQueryCache().getAll().some(failed));

  if (!visible) return null;
  return <LoadFailed onRetry={() => { void client.refetchQueries({ predicate: failed }); }} />;
}
