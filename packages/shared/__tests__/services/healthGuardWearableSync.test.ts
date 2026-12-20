jest.mock('@/services/apiClient', () => {
  const client = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  };
  return { __esModule: true, default: client, apiClient: client };
});

jest.mock('expo-linking', () => ({
  createURL: jest.fn((path: string, opts?: { queryParams?: Record<string, string> }) => {
    const q = opts?.queryParams ? `?${new URLSearchParams(opts.queryParams).toString()}` : '';
    return `mana-community://${path.replace(/^\//, '')}${q}`;
  }),
}));

import { Platform } from 'react-native';
import api from '@/services/apiClient';
import { healthGuardService } from '@/services/healthGuardService';
import {
  buildMobileOAuthRedirectUri,
  probeNativeHealthBridge,
  syncConsentedObservations,
  syncNativeDeviceBridge,
} from '@/services/healthSyncBridge';

describe('HealthGuard wearable & provider sync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reports native health bridge unavailable honestly when native module is not linked', async () => {
    const originalOs = Platform.OS;
    try {
      (Platform as { OS: string }).OS = 'android';
      const androidProbe = probeNativeHealthBridge('HEALTH_CONNECT');
      expect(androidProbe.supportedOnPlatform).toBe(true);
      expect(androidProbe.nativeModuleLinked).toBe(false);
      expect(probeNativeHealthBridge('APPLE_HEALTH').supportedOnPlatform).toBe(false);

      const outcome = await syncNativeDeviceBridge('HEALTH_CONNECT', ['STEPS']);
      expect(outcome.status).toBe('UNAVAILABLE_IN_BINARY');
      expect(outcome.accepted).toBe(0);

      (Platform as { OS: string }).OS = 'ios';
      const iosProbe = probeNativeHealthBridge('APPLE_HEALTH');
      expect(iosProbe.supportedOnPlatform).toBe(true);
      expect(iosProbe.nativeModuleLinked).toBe(false);
      expect(probeNativeHealthBridge('HEALTH_CONNECT').supportedOnPlatform).toBe(false);
    } finally {
      (Platform as { OS: string }).OS = originalOs;
    }
  });

  it('saves consent before uploading observations via syncConsentedObservations', async () => {
    (api.put as jest.Mock).mockResolvedValueOnce({ data: [] });
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { accepted: 1 } });

    const res = await syncConsentedObservations('APPLE_HEALTH', ['STEPS'], [
      {
        sourceRecordId: 'hk-1',
        type: 'STEPS',
        numericValue: 6200,
        unit: 'count',
        startedAt: '2026-12-08T00:00:00Z',
        endedAt: '2026-12-08T08:00:00Z',
      },
    ]);

    expect(api.put).toHaveBeenCalledWith('/api/healthguard/health-data/consents', {
      provider: 'APPLE_HEALTH',
      consentVersion: 'mobile-v1',
      grantedScopes: ['STEPS'],
    });
    expect(api.post).toHaveBeenCalledWith('/api/healthguard/health-data/observations', {
      provider: 'APPLE_HEALTH',
      observations: [
        expect.objectContaining({ sourceRecordId: 'hk-1', type: 'STEPS', numericValue: 6200 }),
      ],
    });
    expect(res.status).toBe('SYNCED');
    expect(res.accepted).toBe(1);
  });

  it('builds mobile OAuth deep-link redirect URI and invokes provider endpoints', async () => {
    const uri = buildMobileOAuthRedirectUri('FITBIT');
    expect(uri).toBe('mana-community://healthguard/wearable?provider=FITBIT');

    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    await healthGuardService.getWearableProviders();
    expect(api.get).toHaveBeenCalledWith('/api/healthguard/wearables/providers');
  });
});
