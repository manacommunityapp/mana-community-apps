import api from '@/services/apiClient';
import type { LiveStreamResponse, LiveStreamUpdate, StreamCameraRequest } from '@/types/api';

export type StreamKind = 'match' | 'event';

const MAX_MESSAGES = 100;

export const streamPath = (kind: StreamKind, id: number) =>
  kind === 'match' ? `/sports/matches/${id}/stream` : `/events/${id}/stream`;

export const streamTopic = (kind: StreamKind, id: number) =>
  kind === 'match' ? `/topic/match/${id}/stream` : `/topic/events/${id}/stream`;

export const streamService = {
  get: async (kind: StreamKind, id: number) =>
    (await api.get<LiveStreamResponse>(streamPath(kind, id))).data,

  start: async (kind: StreamKind, id: number, title?: string) =>
    (await api.post<LiveStreamResponse>(`${streamPath(kind, id)}/start`, { title })).data,

  end: async (kind: StreamKind, id: number) =>
    (await api.put<LiveStreamResponse>(`${streamPath(kind, id)}/end`)).data,

  addCamera: async (kind: StreamKind, id: number, camera: StreamCameraRequest) =>
    (await api.post<LiveStreamResponse>(`${streamPath(kind, id)}/cameras`, camera)).data,

  removeCamera: async (kind: StreamKind, id: number, cameraId: number) =>
    (await api.delete<LiveStreamResponse>(`${streamPath(kind, id)}/cameras/${cameraId}`)).data,

  switchCamera: async (kind: StreamKind, id: number, cameraId: number) =>
    (await api.put<LiveStreamResponse>(`${streamPath(kind, id)}/cameras/${cameraId}/active`)).data,

  chat: async (kind: StreamKind, id: number, text: string) =>
    (await api.post<LiveStreamResponse>(`${streamPath(kind, id)}/chat`, { text, commentary: false })).data,

  commentary: async (kind: StreamKind, id: number, text: string) =>
    (await api.post<LiveStreamResponse>(
      `${streamPath(kind, id)}/${kind === 'match' ? 'chat' : 'commentary'}`, { text, commentary: true },
    )).data,
};

/** Merges a live update into what is on screen. */
export function applyStreamUpdate(
  current: LiveStreamResponse | undefined, update: LiveStreamUpdate,
): LiveStreamResponse | undefined {
  if (!current) return current;
  if (update.type === 'STATE' && update.stream) {
    return { ...update.stream, messages: current.messages };
  }
  const { message } = update;
  if (update.type === 'MESSAGE' && message && !current.messages.some((m) => m.id === message.id)) {
    return { ...current, messages: [...current.messages, message].slice(-MAX_MESSAGES) };
  }
  return current;
}
