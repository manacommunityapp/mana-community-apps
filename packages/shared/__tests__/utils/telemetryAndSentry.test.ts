/**
 * telemetryAndSentry.test.ts
 *
 * Verifies distributed tracing headers (`trace_id`, `traceparent`, `app_version`,
 * `network_type`, anonymized `society_id`), Sentry telemetry tagging on mobile crashes /
 * slow APIs / failed push notifications, and PII scrubbing via `beforeSend`.
 */

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { sentryDsn: 'https://test@sentry.io/1' } } },
}));

const mockSetTag = jest.fn();
const mockSetExtras = jest.fn();
const mockCaptureException = jest.fn();

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  setUser: jest.fn(),
  addBreadcrumb: jest.fn(),
  captureException: (...args: unknown[]) => mockCaptureException(...args),
  withScope: (cb: (scope: { setTag: typeof mockSetTag; setExtras: typeof mockSetExtras }) => void) =>
    cb({ setTag: mockSetTag, setExtras: mockSetExtras }),
}));

import {
  anonymizeSocietyId,
  buildTelemetryHeaders,
  setTelemetryNetworkType,
  setTenantCommunityId,
  setTenantContext,
} from '@/services/apiClient';
import { captureErrorWithTelemetry, scrubSentryEvent } from '@/utils/sentry';
import { CONFIG } from '@/constants/config';

beforeEach(() => {
  jest.clearAllMocks();
  setTenantContext(null);
  setTelemetryNetworkType('UNKNOWN');
});

describe('Distributed tracing & release telemetry headers', () => {
  it('attaches trace_id, traceparent, app_version, network_type, anonymized society_id, towerId, flatId, and userId', () => {
    setTenantContext({ communityId: 412, towerId: 12, flatId: 804, userId: 42 });
    setTelemetryNetworkType('2G');

    const headers = buildTelemetryHeaders('tr-gate-001');

    expect(headers['X-Trace-Id']).toBe('tr-gate-001');
    expect(headers['X-Correlation-Id']).toBe('tr-gate-001');
    expect(headers['traceparent']).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(headers['X-App-Version']).toBe(CONFIG.VERSION);
    expect(headers['X-Network-Type']).toBe('2G');
    expect(headers['X-Community-ID']).toBe('412');
    expect(headers['X-Tower-Id']).toBe('12');
    expect(headers['X-Flat-Id']).toBe('804');
    expect(headers['X-User-Id']).toBe('42');
    expect(headers['X-Anonymized-Society-ID']).toMatch(/^soc_[0-9a-f]{8}$/);
    expect(headers['X-Anonymized-Society-ID']).not.toContain('412');

    setTenantContext(null);
    const clearedHeaders = buildTelemetryHeaders('tr-gate-002');
    expect(clearedHeaders['X-Community-ID']).toBeUndefined();
    expect(clearedHeaders['X-Tower-Id']).toBeUndefined();
    expect(clearedHeaders['X-Flat-Id']).toBeUndefined();
    expect(clearedHeaders['X-User-Id']).toBeUndefined();
  });

  it('anonymizeSocietyId is deterministic and hides raw integer ID', () => {
    const a = anonymizeSocietyId(101);
    const b = anonymizeSocietyId(101);
    const c = anonymizeSocietyId(202);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain('101');
  });
});

describe('Sentry crash, slow-API & push-failure telemetry + PII scrubbing', () => {
  it('tags push failures & slow APIs with anonymized society_id, app_version, network_type, and trace_id', () => {
    const socToken = anonymizeSocietyId(412);

    captureErrorWithTelemetry(new Error('FCM_WAKEUP_TIMEOUT'), {
      anonymizedSocietyId: socToken,
      appVersion: '5.2.0',
      networkType: '4G',
      traceId: 'trace-push-99',
      failureCategory: 'PUSH_FAILURE',
      extra: {
        residentPhone: '9876543210',
        endpoint: '/api/notifications/matrix/cascade-probe',
        latencyMs: 4200,
      },
    });

    expect(mockSetTag).toHaveBeenCalledWith('society_id', socToken);
    expect(mockSetTag).toHaveBeenCalledWith('app_version', '5.2.0');
    expect(mockSetTag).toHaveBeenCalledWith('network_type', '4G');
    expect(mockSetTag).toHaveBeenCalledWith('trace_id', 'trace-push-99');
    expect(mockSetTag).toHaveBeenCalledWith('failure_category', 'PUSH_FAILURE');
    expect(mockSetExtras).toHaveBeenCalledWith({
      residentPhone: '[REDACTED]',
      endpoint: '/api/notifications/matrix/cascade-probe',
      latencyMs: 4200,
    });
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });

  it('scrubs Aadhaar, PAN, phone, and tokens inside beforeSend', () => {
    const scrubbed = scrubSentryEvent({
      type: undefined,
      user: { id: '42', email: 'resident@example.com' },
      tags: { society_id: 'soc_deadbeef' },
      extra: {
        aadhaarInput: '1234 5678 9012',
        panNumber: 'ABCDE1234F',
        authorization: 'Bearer secret-jwt',
        gate: 'MAIN_GATE',
      },
    });

    expect(scrubbed?.user).toEqual({ id: '42' });
    expect(scrubbed?.extra?.aadhaarInput).toBe('[REDACTED]');
    expect(scrubbed?.extra?.panNumber).toBe('[REDACTED]');
    expect(scrubbed?.extra?.authorization).toBe('[REDACTED]');
    expect(scrubbed?.extra?.gate).toBe('MAIN_GATE');
  });
});
