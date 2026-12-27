import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { appLockService } from '@/services/appLockService';
import { COLORS } from '@/constants/config';

/**
 * Strictly SUPER_ADMIN-only layout with device biometric/PIN unlock gate.
 * Platform-wide ops, incidents, approvals, and retries never load before both checks pass.
 */
export default function PlatformControlLayout() {
  const isLoading = useAuth((s) => s.isLoading);
  const isSuperAdmin = useAuth((s) => s.isSuperAdmin);
  const logout = useAuth((s) => s.logout);

  const [checkingLock, setCheckingLock] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [lockError, setLockError] = useState('');

  const verifyDeviceUnlock = useCallback(async () => {
    setCheckingLock(true);
    setLockError('');
    try {
      const hasDeviceAuth = await appLockService.hasDeviceAuth();
      if (!hasDeviceAuth) {
        // No biometric/passcode enrolled on this device (e.g., simulator/dev); allow signed-in SUPER_ADMIN.
        setUnlocked(true);
        return;
      }
      const res = await appLockService.authenticateBiometrics('Unlock Mana Control');
      if (res.success) {
        setUnlocked(true);
      } else {
        setUnlocked(false);
        setLockError(res.error || 'Biometric verification required.');
      }
    } catch {
      setUnlocked(false);
      setLockError('Could not complete device authentication.');
    } finally {
      setCheckingLock(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && isSuperAdmin) {
      void verifyDeviceUnlock();
    } else if (!isLoading) {
      setCheckingLock(false);
    }
  }, [isLoading, isSuperAdmin, verifyDeviceUnlock]);

  if (isLoading || checkingLock) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.muted}>Verifying SUPER_ADMIN access…</Text>
      </SafeAreaView>
    );
  }

  if (!isSuperAdmin) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Access Restricted</Text>
        <Text style={styles.body}>Mana Control is strictly limited to SUPER_ADMIN accounts.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => void logout()}>
          <Text style={styles.buttonText}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!unlocked) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Mana Control Locked</Text>
        <Text style={styles.body}>{lockError || 'Authenticate with Face ID, Fingerprint, or device passcode to continue.'}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => void verifyDeviceUnlock()}>
          <Text style={styles.buttonText}>Unlock</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.secondaryBtn} onPress={() => void logout()}>
          <Text style={styles.secondaryText}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: COLORS.text,
        headerStyle: { backgroundColor: COLORS.surface },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Platform Health' }} />
      <Stack.Screen name="incidents" options={{ title: 'Incidents & Alerts' }} />
      <Stack.Screen name="approvals" options={{ title: 'Change Approvals' }} />
      <Stack.Screen name="jobs" options={{ title: 'Jobs & Failed Webhooks' }} />
      <Stack.Screen name="tenants" options={{ title: 'Tenant Quick Status' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: COLORS.background },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  body: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center' },
  muted: { fontSize: 13, color: COLORS.textMuted },
  button: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondaryBtn: { paddingHorizontal: 16, paddingVertical: 10 },
  secondaryText: { color: COLORS.error, fontWeight: '600', fontSize: 14 },
});
