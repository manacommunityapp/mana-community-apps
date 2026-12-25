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
import apps from '@/platform/apps.json';

const HR_ROUTES: Record<string, string> = {
  HR_LEAVE_REQUEST: '/hrm/approvals',
  HR_LEAVE_DECISION: '/hrm/leaves',
  HR_SHIFT_ASSIGNED: '/hrm/shifts',
  HR_SWAP_REQUEST: '/hrm/shifts',
  HR_SWAP_DECISION: '/hrm/shifts',
  HR_SWAP_APPROVAL: '/hrm',
  HR_EXPENSE_SUBMITTED: '/hrm',
  HR_PAYSLIP: '/hrm/payslips',
  HR_EXPENSE_DECISION: '/hrm/expenses',
  HR_TRAVEL_DECISION: '/hrm/expenses',
  HR_MISSED_CHECK_IN: '/hrm/punch',
  HR_DOCUMENT_EXPIRY: '/hrm/profile',
  HR_DOCUMENT_EXPIRY_REVIEW: '/hrm/compliance-alerts',
};

/** Kinds the server also pushes to the Field app (mana-community-service HrNotifier.FIELD_KINDS). */
const FIELD_KINDS = ['HR_LEAVE_DECISION', 'HR_SHIFT_ASSIGNED', 'HR_SWAP_REQUEST', 'HR_SWAP_DECISION',
  'HR_PAYSLIP', 'HR_MISSED_CHECK_IN', 'HR_DOCUMENT_EXPIRY'];

function includes(appId: string): string[] {
  const registry = (apps as { apps?: unknown }).apps ?? apps;
  const app = Array.isArray(registry)
    ? (registry as { id: string; include: string[] }[]).find(a => a.id === appId)
    : (registry as Record<string, { include: string[] }>)[appId];
  return app?.include ?? [];
}

function appHas(appId: string, route: string): boolean {
  const path = route.replace(/^\//, '');
  return includes(appId).some(i => i === '*' || path === i || path.startsWith(`${i}/`) || (path === 'hrm' && i === 'hrm'));
}

describe('HR push notifications open fixed screens', () => {
  it.each(Object.entries(HR_ROUTES))('%s opens %s', (type, route) => {
    expect(resolveRoute({ type, referenceId: 9, route: '/evil' })).toBe(route);
  });

  it('every HR screen exists in the Workforce app', () => {
    for (const route of Object.values(HR_ROUTES)) {
      expect(appHas('workforce', route)).toBe(true);
    }
  });

  it('every kind pushed to Field opens a screen Field has', () => {
    for (const kind of FIELD_KINDS) {
      expect(appHas('field', HR_ROUTES[kind])).toBe(true);
    }
  });
});

it('an SOS alert opens the live list the app has', () => {
  expect(resolveRoute({ type: 'SOS' })).toBe('/safety');
  expect(appHas('gate', '/guard/tabs/sos')).toBe(true);
});
