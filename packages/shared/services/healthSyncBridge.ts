import { NativeModules, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { healthGuardService } from './healthGuardService';
import type {
  HealthDataScope,
  HealthObservationInput,
  HealthProvider,
} from '../types/healthguard';

export interface NativeBridgeProbe {
  provider: HealthProvider;
  supportedOnPlatform: boolean;
  nativeModuleLinked: boolean;
  reason?: string;
}

export interface NativeBridgeSyncOutcome {
  status: 'SYNCED' | 'UNAVAILABLE_IN_BINARY' | 'NO_RECORDS';
  accepted: number;
  message: string;
}

const CONSENT_VERSION = 'mobile-v1';

/**
 * Inspects whether a native OS health SDK (Apple HealthKit, Android Health Connect,
 * or Samsung Health) is compiled into the current runtime binary.
 */
export function probeNativeHealthBridge(provider: HealthProvider): NativeBridgeProbe {
  const mods = (NativeModules ?? {}) as Record<string, any>;

  if (provider === 'APPLE_HEALTH') {
    if (Platform.OS !== 'ios') {
      return {
        provider,
        supportedOnPlatform: false,
        nativeModuleLinked: false,
        reason: 'Apple Health (HealthKit) is available only on iOS devices.',
      };
    }
    const linked = Boolean(mods.AppleHealthKit || mods.RNAppleHealthKit || mods.Healthkit);
    return {
      provider,
      supportedOnPlatform: true,
      nativeModuleLinked: linked,
      reason: linked
        ? undefined
        : 'Apple HealthKit native module & entitlement are not linked in this build. Rebuild with HealthKit capability to sync live iOS metrics.',
    };
  }

  if (provider === 'HEALTH_CONNECT') {
    if (Platform.OS !== 'android') {
      return {
        provider,
        supportedOnPlatform: false,
        nativeModuleLinked: false,
        reason: 'Android Health Connect is available only on Android devices.',
      };
    }
    const linked = Boolean(mods.HealthConnect || mods.RNHealthConnect);
    return {
      provider,
      supportedOnPlatform: true,
      nativeModuleLinked: linked,
      reason: linked
        ? undefined
        : 'Android Health Connect native module is not linked in this build. Install react-native-health-connect in a custom dev/EAS build to read live Android records.',
    };
  }

  if (provider === 'SAMSUNG_HEALTH') {
    if (Platform.OS !== 'android') {
      return {
        provider,
        supportedOnPlatform: false,
        nativeModuleLinked: false,
        reason: 'Samsung Health is available only on Android devices.',
      };
    }
    const linked = Boolean(mods.SamsungHealth || mods.HealthConnect);
    return {
      provider,
      supportedOnPlatform: true,
      nativeModuleLinked: linked,
      reason: linked
        ? undefined
        : 'Samsung Health SDK / Health Connect bridge is not linked in this build.',
    };
  }

  return {
    provider,
    supportedOnPlatform: true,
    nativeModuleLinked: false,
    reason: `${provider} syncs via server OAuth2 rather than a local device bridge.`,
  };
}

export function buildMobileOAuthRedirectUri(provider: HealthProvider): string {
  return Linking.createURL('/healthguard/wearable', {
    queryParams: { provider },
  });
}

/**
 * Records explicit user consent and pushes native observations to HealthGuard.
 */
export async function syncConsentedObservations(
  provider: HealthProvider,
  scopes: HealthDataScope[],
  observations: HealthObservationInput[],
): Promise<NativeBridgeSyncOutcome> {
  if (scopes.length === 0) {
    throw new Error('Select at least one health data scope before syncing.');
  }
  await healthGuardService.saveHealthConsents(provider, CONSENT_VERSION, scopes);
  if (observations.length === 0) {
    return {
      status: 'NO_RECORDS',
      accepted: 0,
      message: 'Consent saved. No new observations to upload.',
    };
  }
  const result = await healthGuardService.saveHealthObservations({
    provider,
    observations,
  });
  return {
    status: 'SYNCED',
    accepted: result?.accepted ?? observations.length,
    message: `Uploaded ${result?.accepted ?? observations.length} observation(s) from ${provider}.`,
  };
}

/**
 * Attempts a live read from the linked native OS bridge (when compiled into a custom binary),
 * returning an honest unavailability status otherwise.
 */
export async function syncNativeDeviceBridge(
  provider: HealthProvider,
  scopes: HealthDataScope[],
): Promise<NativeBridgeSyncOutcome> {
  const probe = probeNativeHealthBridge(provider);
  if (!probe.supportedOnPlatform || !probe.nativeModuleLinked) {
    // Still persist Mana consent if requested, while reporting that live OS read needs a native build
    return {
      status: 'UNAVAILABLE_IN_BINARY',
      accepted: 0,
      message: probe.reason ?? 'Native health bridge is not linked in this binary.',
    };
  }

  const mods = (NativeModules ?? {}) as Record<string, any>;
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const to = now.toISOString();
  const collected: HealthObservationInput[] = [];

  if (provider === 'HEALTH_CONNECT' && mods.HealthConnect?.readRecords) {
    if (scopes.includes('STEPS')) {
      const res = await mods.HealthConnect.readRecords('Steps', {
        timeRangeFilter: { operator: 'between', startTime: from, endTime: to },
      });
      const records = Array.isArray(res?.records) ? res.records : [];
      for (const r of records) {
        if (typeof r?.count === 'number' && r?.startTime && r?.endTime) {
          collected.push({
            sourceRecordId: String(r.metadata?.id ?? `hc:steps:${r.startTime}`),
            sourceApp: r.metadata?.dataOrigin ?? 'Health Connect',
            type: 'STEPS',
            numericValue: r.count,
            unit: 'count',
            startedAt: r.startTime,
            endedAt: r.endTime,
          });
        }
      }
    }
  }

  return syncConsentedObservations(provider, scopes, collected);
}
