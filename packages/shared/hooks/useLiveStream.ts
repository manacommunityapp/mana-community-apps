import { useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { applyStreamUpdate, streamService, streamTopic, type StreamKind } from '@/services/streamService';
import { websocketManager } from '@/services/websocketManager';
import type { LiveStreamResponse, LiveStreamUpdate } from '@/types/api';

/** Changes arrive over the live connection; the slow refresh covers the times it is down. */
const FALLBACK_REFRESH_MS = 30_000;

export function useLiveStream(kind: StreamKind, id: number) {
  const queryClient = useQueryClient();
  const enabled = Number.isInteger(id) && id > 0;

  const query = useQuery({
    queryKey: ['live-stream', kind, id],
    queryFn: () => streamService.get(kind, id),
    enabled,
    refetchInterval: FALLBACK_REFRESH_MS,
  });
  const { refetch } = query;

  const setStream = useCallback((stream: LiveStreamResponse) => {
    queryClient.setQueryData(['live-stream', kind, id], stream);
  }, [queryClient, kind, id]);

  useEffect(() => {
    if (!enabled) return undefined;
    const unsubscribe = websocketManager.subscribe(streamTopic(kind, id), (update: LiveStreamUpdate) => {
      queryClient.setQueryData<LiveStreamResponse>(['live-stream', kind, id], (now) => applyStreamUpdate(now, update));
    });
    const stopWatching = websocketManager.onConnect(() => { void refetch(); });
    return () => {
      unsubscribe();
      stopWatching();
    };
  }, [enabled, kind, id, queryClient, refetch]);

  return { ...query, setStream };
}
