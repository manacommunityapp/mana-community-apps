/** Builds an app's Expo config from the shared base (packages/shared/app.json) and apps.json. */
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const base = require('../packages/shared/app.json').expo;
const apps = require('../packages/shared/platform/apps.json');

const SHARED = '../../packages/shared/';
const asset = (p) => SHARED + p.replace(/^\.\//, '');
const ANDROID = (names) => names.map((n) => `android.permission.${n}`);

/** Only declared where a screen uses them: the driver screen is the one that tracks in the background. */
const BACKGROUND_LOCATION = ANDROID(['ACCESS_BACKGROUND_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION']);
const BASE_PERMISSIONS = ANDROID([
  'CAMERA', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE', 'USE_BIOMETRIC', 'USE_FINGERPRINT',
  'POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM',
]);
const LOCATION = ANDROID(['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']);

/** Cleartext HTTP is for local development against a private address only. */
function allowsLocalCleartext() {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL || '';
  const profile = process.env.EAS_BUILD_PROFILE;
  if (process.env.NODE_ENV === 'production' || (profile && profile !== 'development') || !apiUrl.startsWith('http://')) return false;
  try {
    return /^(localhost$|127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(new URL(apiUrl).hostname);
  } catch { return false; }
}

/**
 * Firebase config for Android push. One file holds every app's package. On EAS it comes from the
 * GOOGLE_SERVICES_JSON file variable; locally from packages/shared/google-services.json (git-ignored).
 */
function googleServicesFile() {
  if (process.env.GOOGLE_SERVICES_JSON) return process.env.GOOGLE_SERVICES_JSON;
  const local = path.join(__dirname, '../packages/shared/google-services.json');
  return fs.existsSync(local) ? SHARED + 'google-services.json' : undefined;
}

/** Push needs both an Expo project and Firebase. A store build without them fails here, not on phones. */
function checkPush(id, app, firebase) {
  const profile = process.env.EAS_BUILD_PROFILE;
  if (!profile || profile === 'development') return;
  const missing = [
    !app.easProjectId && 'no easProjectId in apps.json',
    !firebase && 'no Firebase file (set the EAS file variable GOOGLE_SERVICES_JSON)',
  ].filter(Boolean);
  if (!missing.length) return;
  const message = `${app.name} (${id}) has ${missing.join(' and ')}, so push notifications will not work.`;
  if (profile === 'production') throw new Error(message);
  console.warn(`[app-config] ${message}`);
}

module.exports = function createAppConfig(id) {
  const app = apps[id];
  if (!app) throw new Error(`Unknown app "${id}" in apps.json`);
  const tracks = Boolean(app.backgroundLocation);
  const uses = (pkg) => Boolean(require(`../apps/${id}/package.json`).dependencies[pkg]);
  const linked = id === 'community'; // only Community is verified for app.manacommunity.com
  const firebase = googleServicesFile();
  checkPush(id, app, firebase);

  const plugins = base.plugins.filter((p) => p[0] !== 'expo-location' || uses('expo-location')).map((plugin) => {
    const [name, options] = Array.isArray(plugin) ? plugin : [plugin];
    if (name === 'expo-notifications') return [name, { ...options, icon: asset(options.icon) }];
    if (name === 'expo-image-picker') {
      return [name, {
        photosPermission: `${app.name} needs access to your photos to attach pictures.`,
        cameraPermission: `${app.name} needs access to your camera.`,
        // No screen records audio or video, so don't ask for the microphone. `false` also
        // blocks RECORD_AUDIO in the Android manifest when another package (expo-camera)
        // would add it. Video consultations will need it back for Health Pro.
        microphonePermission: false,
      }];
    }
    if (name === 'expo-local-authentication') return [name, { faceIDPermission: `Use Face ID to sign in to ${app.name}.` }];
    if (name === 'expo-location') {
      return [name, {
        locationWhenInUsePermission: `${app.name} uses your location while you use the app.`,
        ...(tracks
          ? { locationAlwaysAndWhenInUsePermission: options.locationAlwaysAndWhenInUsePermission }
          : { locationAlwaysAndWhenInUsePermission: false, locationAlwaysPermission: false }),
        isIosBackgroundLocationEnabled: tracks,
        isAndroidBackgroundLocationEnabled: tracks,
        isAndroidForegroundServiceEnabled: tracks,
      }];
    }
    if (name === 'expo-build-properties' && allowsLocalCleartext()) {
      return [name, { ...options, android: { ...options.android, usesCleartextTraffic: true } }];
    }
    return plugin;
  });

  return {
    ...base,
    name: app.name,
    slug: app.slug,
    scheme: app.scheme,
    icon: asset(base.icon),
    splash: { ...base.splash, image: asset(base.splash.image) },
    web: { ...base.web, favicon: asset(base.web.favicon) },
    ios: {
      supportsTablet: id === 'gate',
      bundleIdentifier: app.identifier,
      buildNumber: base.ios.buildNumber,
      ...(linked ? { associatedDomains: base.ios.associatedDomains } : {}),
      ...(tracks ? { infoPlist: base.ios.infoPlist } : {}),
    },
    android: {
      adaptiveIcon: { ...base.android.adaptiveIcon, foregroundImage: asset(base.android.adaptiveIcon.foregroundImage) },
      package: app.identifier,
      allowBackup: base.android.allowBackup,
      ...(firebase ? { googleServicesFile: firebase } : {}),
      permissions: [...BASE_PERMISSIONS, ...(uses('expo-location') ? LOCATION : []), ...(tracks ? BACKGROUND_LOCATION : [])],
      ...(linked ? { intentFilters: base.android.intentFilters } : {}),
    },
    plugins,
    extra: {
      router: base.extra.router,
      manaApp: id,
      ...(app.easProjectId ? { eas: { projectId: app.easProjectId } } : {}),
    },
  };
};
