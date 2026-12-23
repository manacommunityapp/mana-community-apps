import { MAX_GUARD_OFFLINE_SESSION_MS, resolveIdleAction } from '@/hooks/useIdleTimeout';
import { tokenStore } from '@/services/apiClient';
import { appLockService } from '@/services/appLockService';

let mockEnrolledLevel = 0;
let mockHasHardware = false;
let mockIsEnrolled = false;
let mockSaltCounter = 0;

jest.mock('react-native', () => ({
  Platform: { OS: 'android', select: (obj: Record<string, unknown>) => obj.android },
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    __store: store,
    getItemAsync: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    setItemAsync: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
  };
});

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA256' },
  CryptoEncoding: { HEX: 'hex' },
  getRandomBytesAsync: jest.fn((len: number) => {
    mockSaltCounter += 1;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = (mockSaltCounter * 31 + i) & 0xff;
    return Promise.resolve(bytes);
  }),
  digestStringAsync: jest.fn((_alg: string, input: string) =>
    Promise.resolve(require('@/services/offlineGateEngine').sha256Hex(input)),
  ),
}));

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(() => Promise.resolve(mockHasHardware)),
  isEnrolledAsync: jest.fn(() => Promise.resolve(mockIsEnrolled)),
  getEnrolledLevelAsync: jest.fn(() => Promise.resolve(mockEnrolledLevel)),
  supportedAuthenticationTypesAsync: jest.fn(() => Promise.resolve([])),
  authenticateAsync: jest.fn(() => Promise.resolve({ success: false })),
}));

beforeEach(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  (require('expo-secure-store').__store as Map<string, string>).clear();
  mockEnrolledLevel = 0;
  mockHasHardware = false;
  mockIsEnrolled = false;
});

describe('guard per-user PIN & lock persistence', () => {
  it('isolates PINs per guard userId and rejects wrong PINs', async () => {
    expect(await appLockService.hasPin(101)).toBe(false);
    expect(await appLockService.setPin('4829', 101)).toBe(true);
    expect(await appLockService.setPin('9137', 202)).toBe(true);

    expect(await appLockService.hasPin(101)).toBe(true);
    expect(await appLockService.verifyPin('4829', 101)).toBe(true);
    expect(await appLockService.verifyPin('9137', 101)).toBe(false);
    expect(await appLockService.verifyPin('9137', 202)).toBe(true);

    await appLockService.removePin(101);
    expect(await appLockService.hasPin(101)).toBe(false);
    expect(await appLockService.verifyPin('9137', 202)).toBe(true);
  });

  it('persists idle background timestamp and session lock flag cleanly', async () => {
    expect(await appLockService.isSessionLocked()).toBe(false);
    expect(await appLockService.getIdleBackgroundedAt()).toBeNull();

    await appLockService.setIdleBackgroundedAt(1_700_000_000_000);
    await appLockService.setSessionLocked(true);
    expect(await appLockService.getIdleBackgroundedAt()).toBe(1_700_000_000_000);
    expect(await appLockService.isSessionLocked()).toBe(true);

    await appLockService.setIdleBackgroundedAt(null);
    await appLockService.setSessionLocked(false);
    expect(await appLockService.getIdleBackgroundedAt()).toBeNull();
    expect(await appLockService.isSessionLocked()).toBe(false);
  });
});

describe('resolveIdleAction', () => {
  const NOW = 1_700_000_000_000;

  it('logs non-guard users out on 30-minute idle', async () => {
    await appLockService.setPin('1234', 10);
    expect(await resolveIdleAction({ preferLock: false, userId: 10, nowMs: NOW })).toBe('logout');
  });

  it('locks a guard locally when they have a 4-digit PIN within the 24h window', async () => {
    await tokenStore.setLastOnlineAuthAt(NOW - 2 * 3600_000);
    await appLockService.setPin('5678', 10);
    expect(await resolveIdleAction({ preferLock: true, userId: 10, nowMs: NOW })).toBe('lock');
  });

  it('locks a guard locally when device screen lock is enrolled even without an app PIN', async () => {
    await tokenStore.setLastOnlineAuthAt(NOW - 3600_000);
    mockEnrolledLevel = 1; // SecurityLevel.SECRET
    expect(await resolveIdleAction({ preferLock: true, userId: 10, nowMs: NOW })).toBe('lock');
  });

  it('fails closed to logout when neither PIN nor device lock is configured', async () => {
    await tokenStore.setLastOnlineAuthAt(NOW - 3600_000);
    expect(await resolveIdleAction({ preferLock: true, userId: 10, nowMs: NOW })).toBe('logout');
  });

  it('forces logout once 24 hours have passed since last online authentication', async () => {
    await tokenStore.setLastOnlineAuthAt(NOW - MAX_GUARD_OFFLINE_SESSION_MS);
    await appLockService.setPin('5678', 10);
    expect(await resolveIdleAction({ preferLock: true, userId: 10, nowMs: NOW })).toBe('logout');
  });

  it('clears lastOnlineAuthAt on tokenStore.clearAll', async () => {
    await tokenStore.setLastOnlineAuthAt(NOW);
    expect(await tokenStore.getLastOnlineAuthAt()).toBe(NOW);
    await tokenStore.clearAll();
    expect(await tokenStore.getLastOnlineAuthAt()).toBeNull();
  });
});
