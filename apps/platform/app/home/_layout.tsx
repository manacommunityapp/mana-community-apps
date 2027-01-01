import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/context/ThemeContext';
import { appLockService } from '@/services/appLockService';
import { APP_ACCENTS } from '@/constants/theme';
import { ManaAppTabs, type ManaTabScreenConfig } from '@/components/ui';

/**
 * Strictly SUPER_ADMIN-only home tabs with device biometric/PIN unlock gate.
 * Platform-wide ops, incidents, approvals, and tenant controls stay locked until both checks pass.
 */
export default function PlatformHomeTabsLayout() {
  const { palette } = useAppTheme();
  const isLoading = useAuth((s) => s.isLoading);
  const isSuperAdmin = useAuth((s) => s.isSuperAdmin);
  const logout = useAuth((s) => s.logout);
  const accent = APP_ACCENTS.platform.accent;

  const [checkingLock, setCheckingLock] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [lockError, setLockError] = useState('');

  const verifyDeviceUnlock = useCallback(async () => {
    setCheckingLock(true);
    setLockError('');
    try {
      const hasDeviceAuth = await appLockService.hasDeviceAuth();
      if (!hasDeviceAuth) {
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
      <SafeAreaView style={[styles.center, { backgroundColor: palette.appBg }]}>
        <ActivityIndicator size="large" color={accent} />
        <Text style={[styles.muted, { color: palette.textMuted }]}>Verifying SUPER_ADMIN access…</Text>
      </SafeAreaView>
    );
  }

  if (!isSuperAdmin) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: palette.appBg }]}>
        <Text style={[styles.title, { color: palette.text }]}>Access Restricted</Text>
        <Text style={[styles.body, { color: palette.textSecondary }]}>
          Mana Control is strictly limited to SUPER_ADMIN accounts.
        </Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: accent }]} onPress={() => void logout()}>
          <Text style={styles.buttonText}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!unlocked) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: palette.appBg }]}>
        <Text style={[styles.title, { color: palette.text }]}>Mana Control Locked</Text>
        <Text style={[styles.body, { color: palette.textSecondary }]}>
          {lockError || 'Authenticate with Face ID, Fingerprint, or device passcode to continue.'}
        </Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: accent }]} onPress={() => void verifyDeviceUnlock()}>
          <Text style={styles.buttonText}>Unlock</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.secondaryBtn} onPress={() => void logout()}>
          <Text style={[styles.secondaryText, { color: palette.danger }]}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const tabs: ManaTabScreenConfig[] = [
    { name: 'index',     title: 'Alerts',    icon: 'shield-checkmark' },
    { name: 'incidents', title: 'Incidents', icon: 'warning' },
    { name: 'approvals', title: 'Approvals', icon: 'checkmark-done' },
    { name: 'tenants',   title: 'Tenants',   icon: 'business' },
    { name: 'profile',   title: 'Control',   icon: 'settings' },
  ];

  return <ManaAppTabs tabs={tabs} accentColor={accent} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 14, textAlign: 'center' },
  muted: { fontSize: 13 },
  button: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondaryBtn: { paddingHorizontal: 16, paddingVertical: 10 },
  secondaryText: { fontWeight: '600', fontSize: 14 },
});
