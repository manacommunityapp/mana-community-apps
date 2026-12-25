import { useEffect } from 'react';
import { Alert, ActivityIndicator, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { COLORS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import {
  ADMIN_PORTAL_ROLES,
  HRM_MANAGEMENT_ROUTES,
  STAFF_SELF_SERVICE_ROLES,
} from '@/constants/permissions';
import { secureLog } from '@/security/secureLogger';
import { currentApp } from '@/platform/currentApp';

/** Workforce capabilities from HRM records (see /api/v1/workforce/access/me). The HRM API still checks the organisation's roles. */
const HR_MANAGEMENT_CAPABILITIES = ['HR_ADMIN', 'HR_MANAGER', 'HR_LINE_MANAGER'];
const HR_SELF_SERVICE_CAPABILITIES = ['HR_EMPLOYEE', ...HR_MANAGEMENT_CAPABILITIES];

export default function HrmLayout() {
  const { user, isLoading, workforceCapabilities } = useAuth();
  const { hasAnyRole } = usePermissions();
  const router = useRouter();
  const pathname = usePathname();
  const leaf = pathname.replace(/^\/hrm\/?/, '').split('/')[0] || 'index';

  const requiresAdmin = HRM_MANAGEMENT_ROUTES.has(leaf);
  const authorized = !user
    ? false
    : requiresAdmin
      ? hasAnyRole([...ADMIN_PORTAL_ROLES]) || workforceCapabilities.some((c) => HR_MANAGEMENT_CAPABILITIES.includes(c))
      : hasAnyRole([...STAFF_SELF_SERVICE_ROLES]) || workforceCapabilities.some((c) => HR_SELF_SERVICE_CAPABILITIES.includes(c));

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/login');
      return;
    }
    if (!authorized) {
      secureLog.security('UNAUTHORIZED_HRM_ACCESS', { userId: user.id, role: user.role, leaf });
      Alert.alert('Access Denied', 'You do not have permission to access this HR section.');
      router.replace(currentApp.home as never);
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
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="contractors" />
      <Stack.Screen name="contractor-agency" />
      <Stack.Screen name="supervisor-punch" />
      <Stack.Screen name="timeguard" />
      <Stack.Screen name="attendance" />
      <Stack.Screen name="punch" options={{ title: 'Field Attendance Punch' }} />
      <Stack.Screen name="leaves" />
      <Stack.Screen name="apply-leave" options={{ presentation: 'modal' }} />
      <Stack.Screen name="shifts" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="approvals" />
      <Stack.Screen name="payslips" />
      <Stack.Screen name="expenses" />
      <Stack.Screen name="tasks" />
      <Stack.Screen name="helpdesk" />
      <Stack.Screen name="analytics" />
      <Stack.Screen name="compliance" />
      <Stack.Screen name="compliance-alerts" />
      <Stack.Screen name="passport" />
      <Stack.Screen name="pool" options={{ title: 'Workforce Pool' }} />
      <Stack.Screen name="jobs" options={{ title: 'Job Board' }} />
      <Stack.Screen name="handover" options={{ title: 'Duty Handover' }} />
      <Stack.Screen name="integrations" options={{ title: 'Integration Settings' }} />
      <Stack.Screen name="forecasting" options={{ title: 'Forecasting' }} />
    </Stack>
  );
}
