type ExpoCryptoModule = typeof import('expo-crypto');

let cachedCrypto: ExpoCryptoModule | null | undefined;

/**
 * Load Expo Crypto only when a feature actually needs it. Some development
 * binaries may not include its native module; importing it at route-module
 * evaluation time can prevent Expo Router from discovering otherwise valid
 * screens.
 */
export function getExpoCrypto(): ExpoCryptoModule {
  if (cachedCrypto === undefined) {
    try {
      cachedCrypto = require('expo-crypto');
    } catch {
      cachedCrypto = null;
    }
  }

  if (!cachedCrypto) {
    throw new Error('Expo Crypto is unavailable in this app binary. Rebuild or update the native app.');
  }

  return cachedCrypto;
}
