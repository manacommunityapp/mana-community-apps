import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { CONFIG } from '@/constants/config';

// ── Standard API envelope types ────────────────────────────────
export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string | null;
  correlationId: string;
  timestamp: string;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public correlationId?: string,
    public statusCode?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * True when no answer came from the application itself: offline, timed out, or
 * the proxy reports the backend down. Any other response, including a 500, is
 * the server's answer and must not be treated as "offline".
 */
export function isServerUnreachable(err: unknown): boolean {
  if (!axios.isAxiosError(err) || err.code === 'ERR_CANCELED') return false;
  const status = err.response?.status;
  return status === undefined || status === 502 || status === 503 || status === 504;
}

// Last correlationId received from the server
let _lastCorrelationId: string | undefined;
export function getLastCorrelationId(): string | undefined {
  return _lastCorrelationId;
}

// Module-level tenant/unit/user IDs & network type for propagation & tracing telemetry
let _communityId: number | null = null;
let _towerId: number | null = null;
let _flatId: number | null = null;
let _userId: number | string | null = null;

export function setTenantCommunityId(id: number | null): void {
  _communityId = id;
}

export function setTenantTowerId(id: number | null): void {
  _towerId = id;
}

export function setTenantFlatId(id: number | null): void {
  _flatId = id;
}

export function setTenantUserId(id: number | string | null): void {
  _userId = id;
}

export function setTenantContext(ctx: {
  communityId?: number | null;
  towerId?: number | null;
  flatId?: number | null;
  userId?: number | string | null;
} | null): void {
  if (!ctx) {
    _communityId = null;
    _towerId = null;
    _flatId = null;
    _userId = null;
    return;
  }
  if (ctx.communityId !== undefined) _communityId = ctx.communityId ?? null;
  if (ctx.towerId !== undefined) _towerId = ctx.towerId ?? null;
  if (ctx.flatId !== undefined) _flatId = ctx.flatId ?? null;
  if (ctx.userId !== undefined) _userId = ctx.userId ?? null;
}

let authExpiredHandler: (() => void | Promise<void>) | undefined;

/** Lets the auth store clear its in-memory session when refresh is rejected. */
export function setAuthExpiredHandler(handler: (() => void | Promise<void>) | undefined): void {
  authExpiredHandler = handler;
}

export function getTenantContextState(): {
  communityId: number | null;
  towerId: number | null;
  flatId: number | null;
  userId: number | string | null;
} {
  return {
    communityId: _communityId,
    towerId: _towerId,
    flatId: _flatId,
    userId: _userId,
  };
}

let _networkType: string = 'UNKNOWN';
export function setTelemetryNetworkType(networkType: string): void {
  _networkType = networkType || 'UNKNOWN';
}

export function getTelemetryNetworkType(): string {
  return _networkType;
}

/** Anonymizes society/community ID into a deterministic short token for external crash telemetry. */
export function anonymizeSocietyId(societyId: number | string | null | undefined): string {
  if (societyId == null || societyId === '') return 'anon';
  const raw = `mana-society:${societyId}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `soc_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildTelemetryHeaders(traceId?: string): Record<string, string> {
  const corr = traceId || generateCorrelationId();
  const headers: Record<string, string> = {
    'X-Platform': 'mobile',
    'X-App-Version': CONFIG.VERSION,
    'X-Network-Type': _networkType,
    'X-Correlation-ID': corr,
    'X-Correlation-Id': corr,
    'X-Trace-Id': corr,
    'traceparent': generateTraceparent(),
  };
  if (_communityId != null) {
    headers['X-Community-ID'] = String(_communityId);
    headers['X-Anonymized-Society-ID'] = anonymizeSocietyId(_communityId);
  }
  if (_towerId != null) {
    headers['X-Tower-Id'] = String(_towerId);
  }
  if (_flatId != null) {
    headers['X-Flat-Id'] = String(_flatId);
  }
  if (_userId != null && _userId !== '') {
    headers['X-User-Id'] = String(_userId);
  }
  return headers;
}

const ACCESS_TOKEN_KEY      = 'mana_access_token';
const REFRESH_TOKEN_KEY     = 'mana_refresh_token';
const PUSH_TOKEN_KEY        = 'mana_push_token';
const LAST_ONLINE_AUTH_KEY  = 'mana_last_online_auth_at';
// Encrypted snapshot of the last-known UserProfileResponse, used for offline launch.
// Written after every successful getProfile() call; cleared on logout.
const CACHED_PROFILE_KEY    = 'mana_cached_profile';

const webStore = {
  getItemAsync: (key: string) => Promise.resolve(typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null),
  setItemAsync: (key: string, value: string) => { try { localStorage.setItem(key, value); } catch {} return Promise.resolve(); },
  deleteItemAsync: (key: string) => { try { localStorage.removeItem(key); } catch {} return Promise.resolve(); },
};

const store = Platform.OS === 'web' && typeof localStorage !== 'undefined' ? webStore : SecureStore;

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let _cachedAccessToken: string | null = null;
export function getAccessTokenSync(): string | null {
  return _cachedAccessToken;
}

// ── Token helpers ──────────────────────────────────────────────
export const tokenStore = {
  getAccess:          async () => {
    const t = await store.getItemAsync(ACCESS_TOKEN_KEY);
    _cachedAccessToken = t;
    return t;
  },
  getRefresh:         () => store.getItemAsync(REFRESH_TOKEN_KEY),
  getPushToken:       () => store.getItemAsync(PUSH_TOKEN_KEY),
  setAccess:          (t: string) => {
    _cachedAccessToken = t;
    return store.setItemAsync(ACCESS_TOKEN_KEY, t, SECURE_STORE_OPTIONS);
  },
  setRefresh:         (t: string) => store.setItemAsync(REFRESH_TOKEN_KEY, t, SECURE_STORE_OPTIONS),
  setPushToken:       (t: string) => store.setItemAsync(PUSH_TOKEN_KEY, t, SECURE_STORE_OPTIONS),
  clearPushToken:     () => store.deleteItemAsync(PUSH_TOKEN_KEY),
  // Cached profile for offline launch
  getCachedProfile:   () => store.getItemAsync(CACHED_PROFILE_KEY),
  setCachedProfile:   (json: string) => store.setItemAsync(CACHED_PROFILE_KEY, json, SECURE_STORE_OPTIONS),
  clearCachedProfile: () => store.deleteItemAsync(CACHED_PROFILE_KEY),
  getLastOnlineAuthAt: async (): Promise<number | null> => {
    const raw = await store.getItemAsync(LAST_ONLINE_AUTH_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  },
  setLastOnlineAuthAt: (epochMs = Date.now()) =>
    store.setItemAsync(LAST_ONLINE_AUTH_KEY, String(epochMs), SECURE_STORE_OPTIONS),
  clearAll:           async () => {
    _cachedAccessToken = null;
    await Promise.allSettled([
      store.deleteItemAsync(ACCESS_TOKEN_KEY),
      store.deleteItemAsync(REFRESH_TOKEN_KEY),
      store.deleteItemAsync(PUSH_TOKEN_KEY),
      store.deleteItemAsync(CACHED_PROFILE_KEY),
      store.deleteItemAsync(LAST_ONLINE_AUTH_KEY),
    ]);
  },
};

// Eagerly hydrate access token cache (deferred one microtask so test mocks finish initializing)
Promise.resolve()
  .then(() => store.getItemAsync(ACCESS_TOKEN_KEY))
  .then((token) => {
    if (token) _cachedAccessToken = token;
  })
  .catch(() => {});

// ── Axios instance ─────────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: `${CONFIG.API_BASE_URL}/api`,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Helper to normalize endpoint path and prevent double /api prefix ─
export function normalizeApiPath(url?: string): string | undefined {
  if (!url) return url;
  let normalized = url.trim();
  // Strip all redundant leading '/api/' or 'api/' prefixes
  while (normalized.startsWith('/api/') || normalized.startsWith('api/')) {
    if (normalized.startsWith('/api/')) {
      normalized = normalized.substring(4);
    } else if (normalized.startsWith('api/')) {
      normalized = normalized.substring(3);
    }
  }
  if (normalized === '/api' || normalized === 'api') {
    return '';
  }
  if (normalized.length > 0 && !normalized.startsWith('/') && !normalized.startsWith('http://') && !normalized.startsWith('https://')) {
    normalized = '/' + normalized;
  }
  return normalized;
}

function generateCorrelationId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function generateTraceparent(): string {
  let traceId = '';
  let spanId = '';
  for (let i = 0; i < 32; i++) traceId += Math.floor(Math.random() * 16).toString(16);
  for (let i = 0; i < 16; i++) spanId += Math.floor(Math.random() * 16).toString(16);
  return `00-${traceId}-${spanId}-01`;
}

function generateIdempotencyKey(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

// Attach JWT on every request & normalize duplicate /api prefix
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await tokenStore.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;

  if (normalizeApiPath(config.url)?.includes('/auth/logout')) {
    const refreshToken = await tokenStore.getRefresh();
    if (refreshToken) {
      let body: Record<string, unknown> = {};
      try {
        body = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {});
      } catch { /* replace malformed or empty body */ }
      config.data = { ...body, refreshToken };
    }
  }

  const telemetryHeaders = buildTelemetryHeaders();
  Object.entries(telemetryHeaders).forEach(([k, v]) => {
    config.headers[k] = v;
  });

  // Idempotency key for mutating requests
  const method = (config.method ?? '').toUpperCase();
  if (['POST', 'PUT', 'PATCH'].includes(method) && !config.headers['Idempotency-Key']) {
    config.headers['Idempotency-Key'] = generateIdempotencyKey();
  }

  // Fix Double /api Prefix Bug:
  // Since baseURL is configured as `${CONFIG.API_BASE_URL}/api`, any endpoint path passed with
  // a leading '/api/' or 'api/' (e.g. '/api/v1/emergency/sos/trigger') results in '/api/api/...'.
  // Strip the redundant leading '/api' from config.url so the resolved URL is always clean.
  if (config.url) {
    config.url = normalizeApiPath(config.url);
  }

  return config;
});

// Auto-refresh on 401
let refreshing = false;
let refreshQueue: {
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}[] = [];

api.interceptors.response.use(
  (res) => {
    // Capture correlationId from response header
    const hdr = res.headers?.['x-correlation-id'] as string | undefined;
    if (hdr) _lastCorrelationId = hdr;

    // Unwrap ApiEnvelope if present
    const body = res.data as ApiEnvelope<unknown> | unknown;
    if (
      body !== null &&
      typeof body === 'object' &&
      'success' in (body as object) &&
      'data' in (body as object)
    ) {
      const env = body as ApiEnvelope<unknown>;
      if (env.correlationId) _lastCorrelationId = env.correlationId;
      if (!env.success) {
        throw new ApiError(env.message ?? 'Request failed', env.correlationId, res.status);
      }
      res.data = env.data;
    }
    return res;
  },
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url || '';
    const isAuthRoute = url.includes('/auth/login') ||
                        url.includes('/auth/register') ||
                        url.includes('/auth/refresh') ||
                        url.includes('/auth/forgot-password');

    if (error.response?.status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;

      if (refreshing) {
        // Queue calls while refresh is in-flight
        return new Promise((resolve, reject) => {
          refreshQueue.push({
            resolve: (newToken: string) => {
              original.headers.Authorization = `Bearer ${newToken}`;
              resolve(api(original));
            },
            reject: (err: unknown) => reject(err),
          });
        });
      }

      refreshing = true;
      try {
        const refreshToken = await tokenStore.getRefresh();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const { data: responseBody } = await axios.post(`${CONFIG.API_BASE_URL}/api/auth/refresh`, {
          refreshToken,
        }, { timeout: 15_000 });
        const data = (responseBody as { data?: unknown } | null)?.data
          ?? responseBody as { token?: unknown; refreshToken?: unknown };
        const newAccessToken = (data as { token?: unknown } | null)?.token;
        const newRefreshToken = (data as { refreshToken?: unknown } | null)?.refreshToken;
        if (typeof newAccessToken !== 'string' || typeof newRefreshToken !== 'string') {
          throw new Error('Token refresh returned an invalid token pair');
        }

        await tokenStore.setAccess(newAccessToken);
        await tokenStore.setRefresh(newRefreshToken);
        refreshQueue.forEach((p) => p.resolve(newAccessToken));
        refreshQueue = [];
        original.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(original);
      } catch (refreshErr) {
        const status = (refreshErr as { response?: { status?: number } })?.response?.status;
        const noToken = refreshErr instanceof Error && refreshErr.message === 'No refresh token available';
        // Only clear the session when the server explicitly rejected the
        // refresh token. Network failures, timeouts and 5xx responses must not
        // sign the user out mid-session.
        const terminal = noToken || status === 400 || status === 401 || status === 403;
        if (terminal) {
          await tokenStore.clearAll().catch(() => undefined);
          try { await authExpiredHandler?.(); } catch { /* local sign-out must not block request rejection */ }
        }
        refreshQueue.forEach((p) => p.reject(refreshErr));
        refreshQueue = [];
        // On terminal failures the registered auth-store handler signs out so
        // the route guard returns to login. Transient failures keep the session.
        return Promise.reject(refreshErr);
      } finally {
        refreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export { api as apiClient };
export default api;
