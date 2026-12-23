import { useEffect } from 'react';
import { Alert, ActivityIndicator, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import {
  OPS_ATTENDANCE_ROLES,
  OPS_CONTROL_ROLES,
  OPS_SELF_SERVICE_ROUTES,
} from '@/constants/permissions';
import { COLORS } from '@/constants/config';
import { secureLog } from '@/security/secureLogger';

export default function OpsLayout() {
  const { user, isLoading } = useAuth();
  const { hasAnyRole } = usePermissions();
  const router = useRouter();
  const pathname = usePathname();
  const leaf = pathname.replace(/^\/ops\/?/, '').split('/')[0] || 'index';

  const isSelfService = OPS_SELF_SERVICE_ROUTES.has(leaf);
  const authorized = !user
    ? false
    : isSelfService
      ? true
      : leaf === 'attendance'
        ? hasAnyRole([...OPS_ATTENDANCE_ROLES])
        : hasAnyRole([...OPS_CONTROL_ROLES]);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/login');
      return;
    }
    if (!authorized) {
      secureLog.security('UNAUTHORIZED_OPS_ACCESS', { userId: user.id, role: user.role, leaf });
      Alert.alert('Access Denied', 'You do not have permission to access operations controls.');
      router.replace('/tabs/feed');
    }
  }, [isLoading, user, authorized, leaf, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (!authorized) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="passes" />
      <Stack.Screen name="parcels" />
      <Stack.Screen name="move-request" />
      <Stack.Screen name="attendance" />
      <Stack.Screen name="watchlist-check" />
    </Stack>
  );
}
