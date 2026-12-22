import * as SecureStore from 'expo-secure-store';
import api from './apiClient';
import { offlineGateEngine } from './offlineGateEngine';

/**
 * Society tablets that are not gate tablets: the clubhouse counter and lobby displays.
 * A tablet registers once, an admin approves it in Community or Manage, and the secret it
 * got at registration lets a lobby display keep running signed out.
 */
export type DeviceKind = 'CLUBHOUSE_COUNTER' | 'LOBBY_DISPLAY';
export type DeviceStatus = 'PENDING' | 'ACTIVE' | 'BLOCKED';

export interface CommunityDeviceDto {
  id: number;
  deviceId: string;
  kind: DeviceKind;
  label: string;
  status: DeviceStatus;
  createdAt?: string;
  lastSeenAt?: string | null;
}

export interface DeviceStatusDto {
  kind: DeviceKind;
  label: string;
  status: DeviceStatus;
  communityName?: string | null;
}

export interface DisplayNotice {
  id: number;
  title: string;
  body?: string | null;
  category?: string | null;
  priority?: string | null;
  pinned: boolean;
  postedAt?: string | null;
}

export interface DisplayEvent {
  id: number;
  title: string;
  startDate?: string | null;
  startTime?: string | null;
  venue?: string | null;
}

export interface DisplayFeed {
  status: DeviceStatus;
  label: string;
  communityName?: string | null;
  notices: DisplayNotice[];
  events: DisplayEvent[];
  generatedAt?: string;
}

/** What this tablet was set up as. Kept on the device, outside the signed-in session. */
export interface LocalDeviceMode {
  kind: DeviceKind;
  deviceId: string;
  secret: string;
  label: string;
}

const MODE_KEY = 'mana.communityDevice.mode';

let cached: LocalDeviceMode | null | undefined;
const listeners = new Set<(mode: LocalDeviceMode | null) => void>();

async function deviceHeaders(): Promise<Record<string, string>> {
  const mode = await deviceMode.get();
  if (!mode) throw new Error('This tablet has not been set up.');
  return { 'X-Device-Id': mode.deviceId, 'X-Device-Secret': mode.secret };
}

export const deviceMode = {
  async get(): Promise<LocalDeviceMode | null> {
    if (cached !== undefined) return cached;
    try {
      const raw = await SecureStore.getItemAsync(MODE_KEY);
      cached = raw ? (JSON.parse(raw) as LocalDeviceMode) : null;
    } catch {
      cached = null;
    }
    return cached;
  },

  /** The last value read, without waiting. Undefined until the first read finishes. */
  peek(): LocalDeviceMode | null | undefined {
    return cached;
  },

  async set(mode: LocalDeviceMode): Promise<void> {
    await SecureStore.setItemAsync(MODE_KEY, JSON.stringify(mode));
    cached = mode;
    listeners.forEach((l) => l(mode));
  },

  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(MODE_KEY).catch(() => undefined);
    cached = null;
    listeners.forEach((l) => l(null));
  },

  subscribe(listener: (mode: LocalDeviceMode | null) => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

export const communityDeviceService = {
  /** Registers this tablet (signed in) and remembers it. Always waits for an admin's approval. */
  async register(kind: DeviceKind, label: string): Promise<CommunityDeviceDto> {
    const deviceId = await offlineGateEngine.getOrCreateDeviceId();
    const { data } = await api.post<{ device: CommunityDeviceDto; deviceSecret: string }>('/v1/devices/register', {
      deviceId, kind, label,
    });
    await deviceMode.set({ kind, deviceId, secret: data.deviceSecret, label: data.device.label });
    return data.device;
  },

  /** Works signed out. Throws when the server no longer knows this tablet's secret. */
  async status(): Promise<DeviceStatusDto> {
    const { data } = await api.get<DeviceStatusDto>('/v1/devices/status', { headers: await deviceHeaders() });
    return data;
  },

  async displayFeed(): Promise<DisplayFeed> {
    const { data } = await api.get<DisplayFeed>('/v1/devices/display/feed', { headers: await deviceHeaders() });
    return {
      ...data,
      notices: Array.isArray(data?.notices) ? data.notices : [],
      events: Array.isArray(data?.events) ? data.events : [],
    };
  },

  // Admin side (Community and Manage)

  async list(): Promise<CommunityDeviceDto[]> {
    const { data } = await api.get<CommunityDeviceDto[]>('/v1/devices');
    return Array.isArray(data) ? data : [];
  },

  async approve(id: number): Promise<CommunityDeviceDto> {
    const { data } = await api.put<CommunityDeviceDto>(`/v1/devices/${id}/approve`, {});
    return data;
  },

  async setBlocked(id: number, blocked: boolean): Promise<CommunityDeviceDto> {
    const { data } = await api.put<CommunityDeviceDto>(`/v1/devices/${id}/blocked`, { blocked });
    return data;
  },

  async rename(id: number, label: string): Promise<CommunityDeviceDto> {
    const { data } = await api.put<CommunityDeviceDto>(`/v1/devices/${id}/label`, { label });
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/v1/devices/${id}`);
  },
};

/** The short code an admin matches on the approval screen: the last six characters of the id. */
export function deviceCode(deviceId: string): string {
  return deviceId.slice(-6).toUpperCase();
}
