import { useEffect, useState } from 'react';
import { reportUnhandledMutation } from '@/utils/reportUnhandledMutation';
import { AppState, LogBox } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';

// Suppress dev warning and error overlays in the mobile app UI
LogBox.ignoreLogs([
  'Unknown child element passed to Stack',
  'Unknown child element passed to Tabs',
  'VirtualizedLists should never be nested',
  'Non-serializable values were found in the navigation state',
]);
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';
import * as ScreenCapture from 'expo-screen-capture';
import * as Sentry from '@sentry/react-native';
import { QueryClient, QueryClientProvider, MutationCache } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/authService';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { useDeviceSecurity } from '@/hooks/useDeviceSecurity';
import { setupGlobalFonts } from '@/utils/globalFonts';
import { initSentry, setUser, clearUser } from '@/utils/sentry';
import { validateEnvConfig } from '@/utils/security';
import { CONFIG } from '@/constants/config';
import { offlineSyncService } from '@/services/offlineSyncService';
import { backgroundSync } from '@/services/backgroundSync';
import { registerBackgroundSyncTask } from '@/services/backgroundSyncTask';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { defaultHomeForRoles } from '@/hooks/useRoleSwitcher';
import { currentApp, currentAppId, currentAppOwns, roleAllowed } from './currentApp';
import { deviceMode, type LocalDeviceMode } from '@/services/communityDeviceService';
import { WrongAppScreen } from './WrongAppScreen';
import { useAppBiometrics } from '@/hooks/useAppBiometrics';
import { BiometricLockModal } from '@/components/security/BiometricLockModal';
import { TenantProvider } from '@/context/TenantContext';
import { ThemeProvider, useAppTheme } from '@/context/ThemeContext';

SplashScreen.preventAutoHideAsync();
initSentry();
validateEnvConfig(CONFIG.API_BASE_URL, CONFIG.WS_URL);
offlineSyncService.init();
void registerBackgroundSyncTask();

const queryClient = new QueryClient({
  mutationCache: new MutationCache({ onError: reportUnhandledMutation }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function AuthGuard() {
  const { isAuthenticated, isLoading, isGuard, user, roles, workforceCapabilities, workforceLoaded, loadUser, logout, updateUser } = useAuth();
  const router   = useRouter();
  const segments = useSegments();
  const effectiveRoles = [...roles, ...workforceCapabilities];
  // What this tablet was set up as (clubhouse counter or lobby display), if anything.
  const [localMode, setLocalMode] = useState<LocalDeviceMode | null | undefined>(deviceMode.peek());
  const hostsDeviceModes = currentAppOwns('/lobby-display');

  const isPending  = user?.status === 'PENDING' || user?.status === 'SUSPENDED';
  const { isLocked, lock, unlock } = useAppBiometrics();

  usePushNotifications(isAuthenticated && !isPending);
  useIdleTimeout(isAuthenticated && !isPending, logout, {
    preferLock: currentAppId === 'gate' || isGuard,
    userId: user?.id,
    onLock: lock,
  });
  useDeviceSecurity();
  useRealtimeSync(isAuthenticated && !isPending);

  useEffect(() => {
    if (isAuthenticated && user?.id) void backgroundSync.run();
  }, [isAuthenticated, user?.id, user?.communityId]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      setUser(String(user.id), user.email);
    } else {
      clearUser();
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => { loadUser(); }, []);

  useEffect(() => {
    if (!hostsDeviceModes) return;
    void deviceMode.get().then(setLocalMode);
    return deviceMode.subscribe(setLocalMode);
  }, [hostsDeviceModes]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void authService.getProfile().then(updateUser).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [isAuthenticated, updateUser]);

  useEffect(() => {
    if (isLoading) return;
    SplashScreen.hideAsync();

    const group = segments[0] as string | undefined;
    const inAuth        = group === 'auth';
    const inOnboarding  = group === 'onboarding';
    const inDisplay     = group === 'lobby-display';

    if (!isAuthenticated) {
      // A lobby display runs signed out; send a display tablet back to it, never to sign-in.
      if (inDisplay) return;
      if (hostsDeviceModes && localMode === undefined) return;
      if (hostsDeviceModes && localMode?.kind === 'LOBBY_DISPLAY' && !inAuth) {
        router.replace('/lobby-display' as any);
        return;
      }
      // Not logged in → this app's welcome or sign-in screen
      const entryNeedsAuth = !currentApp.entry.startsWith('/onboarding');
      if (!inAuth && (entryNeedsAuth || !inOnboarding)) router.replace(currentApp.entry as any);
      return;
    }

    if (isPending) {
      // Logged in but awaiting admin approval
      if (!inOnboarding) router.replace('/onboarding/pending');
      return;
    }

    // Wait for workforce capability resolution on apps that gate by linked driver/worker/doctor/HR records.
    if (currentApp.workforceGate && !workforceLoaded && !roleAllowed(effectiveRoles)) {
      return;
    }

    // No role for this app: WrongAppOverlay explains, so don't enter any portal.
    if (!roleAllowed(effectiveRoles)) return;

    // Fully verified — send to role-appropriate home
    if (inOnboarding || inAuth) {
      // The clubhouse counter tablet opens the counter for whoever signs in on it.
      if (hostsDeviceModes && localMode?.kind === 'CLUBHOUSE_COUNTER') {
        router.replace('/device-mode/counter' as any);
        return;
      }
      const rawRoles = (user?.roles && user.roles.length > 0)
        ? user.roles
        : (user?.role ? [user.role] : []);
      const home = defaultHomeForRoles([...rawRoles, ...workforceCapabilities]);
      router.replace(home as any);
    }
  }, [isAuthenticated, isLoading, isPending, segments, roles, workforceCapabilities, workforceLoaded, localMode]);

  return (
    <BiometricLockModal
      visible={isAuthenticated && !isPending && isLocked}
      onUnlock={unlock}
    />
  );
}

function ThemedStatusBar() {
  const { palette } = useAppTheme();
  return <StatusBar style={palette.statusBar} />;
}

function ThemedStack() {
  const { palette } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.appBg },
      }}
    />
  );
}

/** Covers the app when the signed-in account has none of the roles it serves. */
function WrongAppOverlay() {
  const { isAuthenticated, isPending, roles, workforceCapabilities, workforceLoaded, logout } = useAuth();
  const effectiveRoles = [...roles, ...workforceCapabilities];
  const waitingForWorkforce = Boolean(currentApp.workforceGate) && !workforceLoaded;
  if (!isAuthenticated || isPending || waitingForWorkforce || roleAllowed(effectiveRoles)) return null;
  return <WrongAppScreen onSignOut={logout} />;
}

function RootLayout() {
  useEffect(() => {
    ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    return () => { ScreenCapture.allowScreenCaptureAsync().catch(() => {}); };
  }, []);

  const [fontsLoaded] = Font.useFonts({
    'Outfit-Regular':    require('../assets/fonts/Outfit-Regular.ttf'),
    'Outfit-SemiBold':   require('../assets/fonts/Outfit-SemiBold.ttf'),
    'Outfit-Bold':       require('../assets/fonts/Outfit-Bold.ttf'),
    'Outfit-ExtraBold':  require('../assets/fonts/Outfit-ExtraBold.ttf'),
    'DMSans-Regular':    require('../assets/fonts/DMSans-Regular.ttf'),
    'DMSans-Medium':     require('../assets/fonts/DMSans-Medium.ttf'),
    'DMSans-SemiBold':   require('../assets/fonts/DMSans-SemiBold.ttf'),
    'DMSans-Bold':       require('../assets/fonts/DMSans-Bold.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded) {
      setupGlobalFonts();
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
        <TenantProvider>
        <QueryClientProvider client={queryClient}>
          <AuthGuard />
          <ThemedStatusBar />
          {/* Screens are discovered from the app's own app/ folder. */}
          <ThemedStack />
          <WrongAppOverlay />
        </QueryClientProvider>
        </TenantProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Only wrap with Sentry in production when Sentry.init has run
export default !__DEV__ ? Sentry.wrap(RootLayout) : RootLayout;
