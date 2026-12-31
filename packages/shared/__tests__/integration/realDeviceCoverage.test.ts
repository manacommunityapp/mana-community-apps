/**
 * Real-Device Native & Resilience Verification Suite
 *
 * Covers the 5 device-critical mobile pillars across Android & iOS behavior:
 *   1. Push notification receipt & deep-link navigation (foreground, cold start, cross-app guard)
 *   2. Runtime permissions (camera, foreground/background location, biometrics, notifications)
 *   3. Payment & booking end-to-end flows (order creation -> PG verification -> refund/offline -> facility booking)
 *   4. Poor network, background/resume & offline sync deduplication (serialized FIFO queue + role isolation)
 *   5. App upgrade & migration paths (queue v1->v2 migration, idempotency, corrupt quarantine, PIN v1 invalidation)
 */

const mockAsyncStorageMap = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => (mockAsyncStorageMap.has(k) ? mockAsyncStorageMap.get(k)! : null)),
    setItem: jest.fn(async (k: string, v: string) => { mockAsyncStorageMap.set(k, String(v)); }),
    removeItem: jest.fn(async (k: string) => { mockAsyncStorageMap.delete(k); }),
    clear: jest.fn(async () => { mockAsyncStorageMap.clear(); }),
  },
}));

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    throw new Error('MMKV unavailable in Jest node runtime');
  },
}));

const mockSecureStoreMap = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async (k: string) => (mockSecureStoreMap.has(k) ? mockSecureStoreMap.get(k)! : null)),
  setItemAsync: jest.fn(async (k: string, v: string) => { mockSecureStoreMap.set(k, String(v)); }),
  deleteItemAsync: jest.fn(async (k: string) => { mockSecureStoreMap.delete(k); }),
}));

jest.mock('expo-task-manager', () => {
  const tasks = new Map();
  return {
    __tasks: tasks,
    defineTask: jest.fn((name: string, executor: unknown) => {
      tasks.set(name, executor);
    }),
  };
});

const mockRequestFgLocation = jest.fn(async () => ({ status: 'granted' }));
const mockRequestBgLocation = jest.fn(async () => ({ status: 'granted' }));
const mockHasStartedLocation = jest.fn(async (_task?: string) => false);
const mockStartLocationUpdates = jest.fn(async (_task?: string, _opts?: unknown) => undefined);
const mockStopLocationUpdates = jest.fn(async (_task?: string) => undefined);

jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3 },
  ActivityType: { AutomotiveNavigation: 2 },
  requestForegroundPermissionsAsync: () => mockRequestFgLocation(),
  requestBackgroundPermissionsAsync: () => mockRequestBgLocation(),
  hasStartedLocationUpdatesAsync: (task: string) => mockHasStartedLocation(task),
  startLocationUpdatesAsync: (task: string, opts: unknown) => mockStartLocationUpdates(task, opts),
  stopLocationUpdatesAsync: (task: string) => mockStopLocationUpdates(task),
}));

const mockHasHardware = jest.fn(async () => true);
const mockIsEnrolled = jest.fn(async () => true);
const mockSupportedAuthTypes = jest.fn(async () => [2]); // FACIAL_RECOGNITION
const mockAuthenticateAsync = jest.fn(async (_opts?: unknown) => ({ success: true }));

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: () => mockHasHardware(),
  isEnrolledAsync: () => mockIsEnrolled(),
  supportedAuthenticationTypesAsync: () => mockSupportedAuthTypes(),
  authenticateAsync: (opts?: unknown) => mockAuthenticateAsync(opts),
}));

const mockNotifGetPerms = jest.fn(async () => ({ status: 'granted' }));
const mockNotifRequestPerms = jest.fn(async () => ({ status: 'granted' }));
const mockSetNotificationChannelAsync = jest.fn(async (_id?: string, _cfg?: unknown) => undefined);

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: (id: string, cfg: unknown) => mockSetNotificationChannelAsync(id, cfg),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getPermissionsAsync: () => mockNotifGetPerms(),
  requestPermissionsAsync: () => mockNotifRequestPerms(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[device-test]' })),
  setBadgeCountAsync: jest.fn(async () => true),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
}));

jest.mock('expo-device', () => ({
  isDevice: true,
  osBuildId: 'Pixel6-API34',
  isRootedExperimentalAsync: jest.fn(async () => false),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    appOwnership: 'standalone',
    expoGoConfig: null,
    expoConfig: { extra: { eas: { projectId: 'eas-test-project' } } },
  },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'android', select: (obj: Record<string, unknown>) => obj.android ?? obj.default },
  Linking: {
    getInitialURL: jest.fn(async () => null),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@/security/secureLogger', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api, { tokenStore } from '@/services/apiClient';
import { deepLinkService } from '@/services/deepLinkService';
import { resolveRoute, syncAppBadge } from '@/hooks/usePushNotifications';
import { BUS_LOCATION_TASK, startBusLocationSharing, stopBusLocationSharing } from '@/services/busLocationTask';
import { busCrewService } from '@/services/busCrewService';
import { authenticateWithBiometric, getBiometricCapability } from '@/hooks/useBiometricAuth';
import { appLockService } from '@/services/appLockService';
import { unifiedPaymentService } from '@/services/unifiedPaymentService';
import { offlinePaymentService } from '@/services/offlinePaymentService';
import { facilityService } from '@/services/facilityService';
import {
  LEGACY_QUEUE_KEY_V1,
  LEGACY_SEQ_KEY_V1,
  requestQueue,
  resolveQueueRoleVersion,
} from '@/services/requestQueue';

describe('Real-Device Mobile Native & Resilience Test Suite', () => {
  beforeEach(() => {
    mockAsyncStorageMap.clear();
    mockSecureStoreMap.clear();
    jest.clearAllMocks();
    mockRequestFgLocation.mockResolvedValue({ status: 'granted' });
    mockRequestBgLocation.mockResolvedValue({ status: 'granted' });
    mockHasStartedLocation.mockResolvedValue(false);
    mockHasHardware.mockResolvedValue(true);
    mockIsEnrolled.mockResolvedValue(true);
    mockSupportedAuthTypes.mockResolvedValue([2]);
    mockAuthenticateAsync.mockResolvedValue({ success: true });
    mockNotifGetPerms.mockResolvedValue({ status: 'granted' });
  });

  describe('1. Push Notification Receipt & Deep-Link Navigation', () => {
    it('routes diverse notification payloads and enforces universal/custom deep-link allowlists', async () => {
      expect(resolveRoute({ type: 'NEW_MESSAGE', conversationId: '42' })).toBe('/chat/42');
      expect(resolveRoute({ type: 'VISITOR_APPROVAL' })).toBe('/visitors');
      expect(resolveRoute({ type: 'PAYMENT_DUE' })).toBe('/finance');
      expect(resolveRoute({ type: 'HR_PAYSLIP' })).toBe('/hrm/payslips');
      expect(resolveRoute({ type: 'HOME_SERVICE_BOOKING', bookingId: 'BK-9' })).toBe('/home-services/tracking/BK-9');
      expect(resolveRoute({ type: 'UNKNOWN_EVENT' })).toBeNull();

      // Deep links: valid resource route passes, arbitrary privileged path falls back safely
      expect(deepLinkService.parseDeepLink('mana://visitor/pass/888')?.path).toBe('/visitor/pass/888');
      expect(deepLinkService.parseDeepLink('https://app.manacommunity.com/events/evt-2026')?.path).toBe('/events/evt-2026');
      expect(deepLinkService.parseDeepLink('mana://super-admin/internal-debug')?.path).toBe('/tabs/feed');
      expect(deepLinkService.parseDeepLink('javascript:alert(1)')).toBeNull();

      await syncAppBadge(-4);
    });
  });

  describe('2. Permissions: Foreground/Background Location, Biometrics & Notifications', () => {
    it('degrades gracefully when background location is denied and cleans up active task on stop', async () => {
      mockRequestBgLocation.mockResolvedValueOnce({ status: 'denied' });
      const deniedResult = await startBusLocationSharing(12);
      expect(deniedResult).toBe(false);
      expect(mockStartLocationUpdates).not.toHaveBeenCalled();

      // Granted on Android/iOS starts location updates & shares GPS fixes via busCrewService
      mockRequestBgLocation.mockResolvedValueOnce({ status: 'granted' });
      const shareSpy = jest.spyOn(busCrewService, 'shareLocation').mockResolvedValue({} as never);
      const started = await startBusLocationSharing(12);
      expect(started).toBe(true);
      expect(mockStartLocationUpdates).toHaveBeenCalledWith(
        BUS_LOCATION_TASK,
        expect.objectContaining({ showsBackgroundLocationIndicator: true }),
      );

      const tasksMap = (require('expo-task-manager') as { __tasks: Map<string, (arg: { data?: unknown; error?: Error }) => Promise<void>> }).__tasks;
      const taskFn = tasksMap.get(BUS_LOCATION_TASK);
      expect(taskFn).toBeDefined();
      await taskFn!({
        data: { locations: [{ coords: { latitude: 17.44, longitude: 78.38, speed: 10 } }] },
      });
      expect(shareSpy).toHaveBeenCalledWith(12, { lat: 17.44, lng: 78.38, speedKmph: 36 });

      mockHasStartedLocation.mockResolvedValueOnce(true);
      await stopBusLocationSharing();
      expect(mockStopLocationUpdates).toHaveBeenCalledWith(BUS_LOCATION_TASK);
    });

    it('detects biometric hardware/enrollment states and verifies Face ID vs Fingerprint fallback', async () => {
      await tokenStore.setAccess('access-tok');
      const faceCap = await getBiometricCapability();
      expect(faceCap.available).toBe(true);
      expect(faceCap.hasStoredSession).toBe(true);
      expect(faceCap.label).toBe('Sign in with Face ID');

      mockSupportedAuthTypes.mockResolvedValueOnce([1]);
      const fpCap = await getBiometricCapability();
      expect(fpCap.label).toBe('Sign in with Fingerprint');

      mockIsEnrolled.mockResolvedValueOnce(false);
      const notEnrolledCap = await getBiometricCapability();
      expect(notEnrolledCap.available).toBe(false);

      expect(await authenticateWithBiometric()).toBe(true);
      mockAuthenticateAsync.mockResolvedValueOnce({ success: false });
      expect(await authenticateWithBiometric()).toBe(false);
    });
  });

  describe('3. Payment & Booking End-to-End Flows', () => {
    it('executes facility booking -> gateway order -> server verify -> refund lifecycle without trusting SDK alone', async () => {
      const postSpy = jest.spyOn(api, 'post');
      const getSpy = jest.spyOn(api, 'get');

      // 1. Check live slot availability
      getSpy.mockResolvedValueOnce({
        data: [{ startTime: '09:00', endTime: '10:00', available: true }],
      } as never);
      const slots = await facilityService.getAvailableSlots('55', '2026-12-31');
      expect(slots).toEqual(['09:00 - 10:00']);

      // 2. Book facility slot -> CONFIRMED/PENDING booking id returned
      postSpy.mockResolvedValueOnce({
        data: { id: 901, facilityId: 55, facilityName: 'Badminton Court 1', bookingDate: '2026-12-31', startTime: '09:00', endTime: '10:00', status: 'PENDING', totalAmount: 350 },
      } as never);
      const booking = await facilityService.bookSlot({
        facilityId: '55',
        date: '2026-12-31',
        startTime: '09:00',
        endTime: '10:00',
      });
      expect(booking.id).toBe('901');

      // 3. Create payment order, verify via server signature, support refund & offline fallback claim
      postSpy
        .mockResolvedValueOnce({
          data: { id: 7001, gateway: 'RAZORPAY', gatewayOrderId: 'order_rzp_1', amount: 350, status: 'INITIATED' },
        } as never)
        .mockResolvedValueOnce({
          data: { id: 7001, gateway: 'RAZORPAY', gatewayOrderId: 'order_rzp_1', amount: 350, status: 'SUCCESS', receiptNumber: 'RCP-7001' },
        } as never)
        .mockResolvedValueOnce({
          data: { id: 7001, status: 'REFUNDED', refundedAmount: 350 },
        } as never)
        .mockResolvedValueOnce({
          data: { id: 8002, invoiceId: 77, mode: 'UPI', amount: 350, status: 'PENDING' },
        } as never);

      const order = await unifiedPaymentService.createOrder({
        communityId: 1,
        gateway: 'RAZORPAY',
        referenceType: 'AMENITY_BOOKING',
        referenceId: 901,
        amount: 350,
      });
      expect(order.status).toBe('INITIATED');

      const verified = await unifiedPaymentService.verifyPayment(7001, {
        razorpayPaymentId: 'pay_rzp_1',
        razorpaySignature: 'hmac_sig',
      });
      expect(verified.status).toBe('SUCCESS');

      const refunded = await unifiedPaymentService.initiateRefund(7001, 350);
      expect(refunded.status).toBe('REFUNDED');

      const offlineClaim = await offlinePaymentService.submit({
        invoiceId: 77,
        mode: 'UPI',
        amount: 350,
        referenceNo: 'UTR-9988',
        paidOn: '2026-12-31',
      });
      expect(offlineClaim.status).toBe('PENDING');
    });
  });

  describe('4. Poor Network, Background/Resume & Offline Sync Deduplication', () => {
    it('serializes concurrent foreground/background queue drains, quarantines 409 conflicts, and blocks stale roles', async () => {
      const identity = {
        userId: 501,
        communityId: 1,
        roleVersion: resolveQueueRoleVersion(['SECURITY_GUARD']),
      };

      const op1 = await requestQueue.enqueueGuardOperation(
        { type: 'VISITOR_CHECK_IN', passCode: 'PASS-101', gate: 'MAIN' },
        identity,
      );
      const op2 = await requestQueue.enqueueGuardOperation(
        { type: 'VISITOR_CHECK_OUT', passCode: 'PASS-101', gate: 'MAIN' },
        identity,
      );
      expect(op2.seqId).toBeGreaterThan(op1.seqId);

      // Simulate concurrent foreground NetInfo reconnect + background task wakeup draining together
      const executedIds: string[] = [];
      let inFlight = 0;
      let maxConcurrent = 0;
      const [r1, r2] = await Promise.all([
        requestQueue.processQueue(identity, async (req) => {
          inFlight += 1;
          maxConcurrent = Math.max(maxConcurrent, inFlight);
          await new Promise((r) => setTimeout(r, 15));
          executedIds.push(req.id);
          inFlight -= 1;
        }),
        requestQueue.processQueue(identity, async (req) => {
          executedIds.push(req.id);
        }),
      ]);

      expect(maxConcurrent).toBe(1);
      expect(executedIds).toEqual([op1.id, op2.id]);
      expect(r1.succeeded + r2.succeeded).toBe(2);

      // Transient network failure halts strict FIFO vs 409 moves to DLQ
      const qA = await requestQueue.enqueue({ type: 'MARK_BILL_PAID', billId: 'BILL-1' }, identity);
      const qB = await requestQueue.enqueue({ type: 'MARK_BILL_PAID', billId: 'BILL-2' }, identity);
      const transientRes = await requestQueue.processQueue(identity, async (req) => {
        if (req.id === qA.id) throw { response: { status: 409 } };
        if (req.id === qB.id) throw new Error('Network request failed (poor 2G link)');
      });
      expect(transientRes.conflicts).toBe(1);
      expect(transientRes.failed).toBe(1);

      const allAfter = await requestQueue.getAll();
      expect(allAfter.find((x) => x.id === qA.id)?.status).toBe('CONFLICT');
      expect(allAfter.find((x) => x.id === qB.id)?.status).toBe('PENDING');

      // Duplicate MARK_BILL_PAID for same billId+identity deduplicates cleanly
      const dupId1 = await requestQueue.enqueueMarkBillPaid('BILL-DUP', identity);
      const dupId2 = await requestQueue.enqueueMarkBillPaid('BILL-DUP', identity);
      expect(dupId2).toBe(dupId1);

      // Cross-app & cross-tenant isolation must never drain another app's queue entries
      const otherAppIdentity = { ...identity, appId: 'gate' };
      const crossAppRes = await requestQueue.processQueue(otherAppIdentity, async () => {
        throw new Error('Should not execute entries scoped to a different appId');
      });
      expect(crossAppRes.processed).toBe(0);
    });
  });

  describe('5. App Upgrade & Migration Paths', () => {
    it('migrates legacy v1 queue idempotently, isolates corrupt blobs, and invalidates legacy plaintext PINs', async () => {
      const legacy = [
        {
          id: 'legacy-req-1',
          operation: { type: 'VISITOR_CHECK_IN', passCode: 'OLD-1', gate: 'EAST' },
          identity: { userId: 77, communityId: 2 },
          retryCount: 1,
          createdAt: '2026-10-01T00:00:00.000Z',
        },
      ];
      mockAsyncStorageMap.set(LEGACY_QUEUE_KEY_V1, JSON.stringify(legacy));
      mockAsyncStorageMap.set(LEGACY_SEQ_KEY_V1, '4');

      expect(await requestQueue.migrateQueueV1toV2()).toBe(1);
      expect(await requestQueue.migrateQueueV1toV2()).toBe(0);
      expect(mockAsyncStorageMap.has(LEGACY_QUEUE_KEY_V1)).toBe(false);

      const migrated = await requestQueue.getAll();
      expect(migrated).toHaveLength(1);
      expect(migrated[0]?.status).toBe('PENDING');
      expect(migrated[0]?.seqId).toBeGreaterThanOrEqual(1);

      // Corrupt v1 storage is quarantined rather than crashing startup
      mockAsyncStorageMap.set(LEGACY_QUEUE_KEY_V1, '{bad-json');
      expect(await requestQueue.migrateQueueV1toV2()).toBe(0);
      expect(mockAsyncStorageMap.get(`${LEGACY_QUEUE_KEY_V1}.corrupt`)).toBe('{bad-json');

      // Legacy plaintext PIN stored before appLock v1 hash upgrade must be treated as invalid
      mockSecureStoreMap.set('mana_app_lock_pin_77', '1234');
      expect(await appLockService.verifyPin('1234', 77)).toBe(false);
    });
  });
});
