(globalThis as any).__DEV__ = true;

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', select: jest.fn((obj) => obj.ios) },
  Linking: {
    getInitialURL: jest.fn().mockResolvedValue(null),
    addEventListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
  },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('expo-device', () => ({
  isDevice: true,
  osBuildId: 'test-build-123',
  isRootedExperimentalAsync: jest.fn().mockResolvedValue(false),
}));

jest.mock('expo-constants', () => ({
  expoConfig: { extra: { eas: { projectId: 'test-project-id' } } },
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'ExponentPushToken[mock]' }),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
}));

jest.mock('@/services/profileService', () => ({
  profileService: {
    addPushToken: jest.fn().mockResolvedValue({}),
    removePushToken: jest.fn().mockResolvedValue({}),
  },
}));

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn().mockResolvedValue(undefined),
  allowScreenCaptureAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn().mockResolvedValue('test_token'),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/security/secureLogger', () => ({
  secureLog: {
    warn: jest.fn(),
    info: jest.fn(),
    security: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

import { resolveRoute } from '@/hooks/usePushNotifications';

describe('Mana Fresh payment notices open the screen that fixes them', () => {
  it.each([
    ['DAILY_BASKET_UNPAID', '/daily-basket'],
    ['DAILY_BASKET_CANCELLED_UNPAID', '/daily-basket'],
    ['DAILY_BASKET_LOW_BALANCE', '/daily-basket'],
    ['DAILY_BASKET_REMINDER', '/daily-basket'],
    ['FRESH_SUBSCRIPTION_SKIPPED', '/fresh'],
  ])('%s opens %s', (type, route) => {
    expect(resolveRoute({ type })).toBe(route);
  });
});
