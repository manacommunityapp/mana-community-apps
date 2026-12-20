import { Stack, useSegments, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { COLORS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { ADMIN_PORTAL_ROLES } from '@/constants/permissions';
import { secureLog } from '@/security';

/**
 * Resident self-service screens that every signed-in user may open.
 * Everything else under /finance is society-level finance administration and is
 * restricted to the admin portal roles.
 */
const RESIDENT_FINANCE_SCREENS = new Set([
  'index',
  'statement',
  'offline-payment',
  'payment-success',
  'payment-failed',
]);

export default function FinanceLayout() {
  const segments = useSegments() as string[];
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { hasAnyRole } = usePermissions();

  const screen = segments[1] as string | undefined;
  // During the first render segments may be empty; treat that as the index route.
  const needsAdmin = !!screen && !RESIDENT_FINANCE_SCREENS.has(screen);
  const authorized = hasAnyRole([...ADMIN_PORTAL_ROLES]);

  useEffect(() => {
    if (isLoading || !user) return;
    if (needsAdmin && !authorized) {
      secureLog.security('UNAUTHORIZED_FINANCE_ACCESS', {
        userId: user.id,
        role: user.role,
        screen,
      });
      router.replace('/tabs/feed');
    }
  }, [isLoading, user, needsAdmin, authorized, screen, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (needsAdmin && !authorized) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="statement" />
      <Stack.Screen name="society-dashboard" />
      <Stack.Screen name="budget" />
      <Stack.Screen name="invoices" />
      <Stack.Screen name="vendors" />
      <Stack.Screen name="expenses" />
      <Stack.Screen name="ledger" />
      <Stack.Screen name="society-reports" />
      <Stack.Screen name="vendor-bills" />
      <Stack.Screen name="accounting" />
      <Stack.Screen name="statutory-tax" />
      <Stack.Screen name="tally-sync" />
      <Stack.Screen name="finops" />
      <Stack.Screen name="unified-vendors" />
      <Stack.Screen name="payment-success" />
      <Stack.Screen name="payment-failed" />
    </Stack>
  );
}
