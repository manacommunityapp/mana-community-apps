import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, TurboModuleRegistry } from 'react-native';
import type { MMKV } from 'react-native-mmkv';

let mmkvInstance: MMKV | null = null;
let mmkvInitialized = false;

function isNitroAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    // Check non-enforcing TurboModule lookup before requiring react-native-mmkv;
    // in Expo Go, NitroModules is not in the native binary and requiring
    // react-native-mmkv triggers Nitro's ModuleNotFoundError during evaluation.
    return (
      TurboModuleRegistry.get('NitroModules') != null ||
      (globalThis as { NitroModulesProxy?: unknown }).NitroModulesProxy != null
    );
  } catch {
    return false;
  }
}

function getMmkv(): MMKV | null {
  if (mmkvInitialized) return mmkvInstance;
  mmkvInitialized = true;
  if (!isNitroAvailable()) {
    mmkvInstance = null;
    return null;
  }
  try {
    const { createMMKV } = require('react-native-mmkv');
    mmkvInstance = createMMKV({ id: 'mana_guard_wal_v1' });
  } catch {
    // Fallback cleanly to AsyncStorage if MMKV hybrid object initialization fails.
    mmkvInstance = null;
  }
  return mmkvInstance;
}

/**
 * Durable crash-safe storage adapter preferring native memory-mapped MMKV
 * for synchronous zero-lag durability, falling back cleanly to AsyncStorage.
 */
export const durableStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const mmkv = getMmkv();
    if (mmkv) {
      return mmkv.getString(key) ?? null;
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    const mmkv = getMmkv();
    if (mmkv) {
      mmkv.set(key, value);
      return;
    }
    await AsyncStorage.setItem(key, value);
  },

  async removeItem(key: string): Promise<void> {
    const mmkv = getMmkv();
    if (mmkv) {
      mmkv.remove(key);
      return;
    }
    await AsyncStorage.removeItem(key);
  },

  isMmkvActive(): boolean {
    return getMmkv() !== null;
  },
};
