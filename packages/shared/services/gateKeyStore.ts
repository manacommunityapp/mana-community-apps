import * as SecureStore from 'expo-secure-store';

const SIGNING_KEY = 'mana_gate_signing_key';

const webStore = {
  getItemAsync: async (key: string) => localStorage.getItem(key),
  setItemAsync: async (key: string, value: string) => localStorage.setItem(key, value),
  deleteItemAsync: async (key: string) => localStorage.removeItem(key),
};

/** Browsers, used only in development, have no secure storage. */
const store = typeof document === 'undefined' ? SecureStore : webStore;

/** Keeps the key that signs this tablet's offline entries in the phone's secure storage, apart from the pass list. */
export const gateKeyStore = {
  async get(): Promise<string | null> {
    return store.getItemAsync(SIGNING_KEY).catch(() => null);
  },

  async set(key: string): Promise<void> {
    await store.setItemAsync(SIGNING_KEY, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },

  async clear(): Promise<void> {
    await store.deleteItemAsync(SIGNING_KEY).catch(() => undefined);
  },
};
