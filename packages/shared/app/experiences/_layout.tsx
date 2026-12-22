import { useEffect } from 'react';
import { Alert, ActivityIndicator, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { COLORS } from '@/constants/config';
import { ADMIN_PORTAL_ROLES, EVENT_ADMIN_PORTAL_ROLES, type UserRole } from '@/constants/permissions';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { secureLog } from '@/security/secureLogger';

const ORGANIZER_ROUTES = new Set(['organizer', 'create']);
const HOST_ALLOWED_ROLES = new Set<UserRole>([
  ...ADMIN_PORTAL_ROLES,
  ...EVENT_ADMIN_PORTAL_ROLES,
  'VENDOR',
  'SPORTS_VENDOR',
  'RESIDENT',
  'MEMBER',
  'OWNER',
  'TENANT',
  'USER',
]);

export default function ExperiencesLayout() {
  const { user, isLoading } = useAuth();
  const { hasAnyRole } = usePermissions();
  const router = useRouter();
  const pathname = usePathname();
  const leaf = pathname.replace(/^\/experiences\/?/, '').split('/')[0] || 'index';

  const requiresHostRole = ORGANIZER_ROUTES.has(leaf);
  const authorized = !user
    ? false
    : requiresHostRole
      ? hasAnyRole([...HOST_ALLOWED_ROLES])
      : true;

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/login');
      return;
    }
    if (!authorized) {
      secureLog.security('UNAUTHORIZED_EXPERIENCES_ACCESS', { userId: user.id, role: user.role, leaf });
      Alert.alert('Access Denied', 'You do not have permission to host experiences.');
      router.replace('/experiences');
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
      <Stack.Screen name="[id]" />
      <Stack.Screen name="my-bookings" />
      <Stack.Screen name="create" />
      <Stack.Screen name="organizer" />
      <Stack.Screen name="partners" />
      <Stack.Screen name="buddy" />
    </Stack>
  );
}
