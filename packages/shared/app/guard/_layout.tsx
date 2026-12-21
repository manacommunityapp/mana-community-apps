import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GateStatusBar } from '@/components/gate/GateStatusBar';
import { GuardPinSetupModal } from '@/components/gate/GuardPinSetupModal';
import { useGuardPortalGuard } from '@/hooks/useRoleGuard';
import { useAuth } from '@/hooks/useAuth';
import { useGateStatus } from '@/hooks/useGateStatus';
import { appLockService } from '@/services/appLockService';
import { t } from '@/utils/i18n';
import { useGateTabletRegistration } from '@/hooks/useGateTablet';
import { COLORS } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';

export default function GuardLayout() {
  const { authorized, isLoading } = useGuardPortalGuard();
  useGateTabletRegistration(authorized && !isLoading);
  const { status } = useGateStatus();
  const userId = useAuth((s) => s.user?.id);
  const logout = useAuth((s) => s.logout);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const promptedUserRef = useRef<number | string | null>(null);

  useEffect(() => {
    if (!authorized || isLoading || !userId || status?.blocked || status?.pending) return;
    if (promptedUserRef.current === userId) return;
    promptedUserRef.current = userId;
    let active = true;
    Promise.all([
      appLockService.hasLocalUnlockMethod(userId),
      appLockService.isSessionLocked(),
    ]).then(([hasUnlock, locked]) => {
      if (active && !hasUnlock && !locked) setShowPinSetup(true);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [authorized, isLoading, userId, status?.blocked, status?.pending]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={GUARD_COLORS.accent} size="large" />
      </View>
    );
  }

  if (!authorized) return null;

  // Nothing in the guard area is usable on a lost tablet. The bar can be tapped to check again.
  if (status?.blocked || status?.pending) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.surface }}>
        <GateStatusBar />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', textAlign: 'center', color: COLORS.text }}>{status.pending ? t('guardOffline.pending', { id: status.pendingDeviceId ?? '' }) : t('guardOffline.blocked')}</Text>
          <TouchableOpacity accessibilityRole="button" style={{ padding: 12 }} onPress={() => void logout()}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.error }}>{t('guardProfile.signOut')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
    <SafeAreaView edges={['top']}>
      <GateStatusBar />
    </SafeAreaView>
    {/* A nested provider, so screens below the bar do not pad for the phone's status bar again. */}
    <SafeAreaProvider style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="tabs" />
        <Stack.Screen name="walk-in" />
        <Stack.Screen name="voice-entry" />
        <Stack.Screen name="contractor-crew" />
        <Stack.Screen name="tabs/attendance" />
        <Stack.Screen name="tabs/handover" />
        <Stack.Screen name="tabs/daily-log" />
        <Stack.Screen name="tabs/scan" />
      </Stack>
    </SafeAreaProvider>
    <GuardPinSetupModal
      visible={showPinSetup}
      userId={userId}
      onDone={() => setShowPinSetup(false)}
      onDismiss={() => setShowPinSetup(false)}
    />
  </View>;
}
