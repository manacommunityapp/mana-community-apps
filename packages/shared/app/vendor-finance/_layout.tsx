import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, View } from 'react-native';
import { useRoleGuard } from '@/hooks/useRoleGuard';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { ADMIN_PORTAL_ROLES } from '@/constants/permissions';
import { COLORS } from '@/constants/config';
import { secureLog } from '@/security/secureLogger';

export default function VendorFinanceLayout() {
  const router = useRouter();
  const { authorized, isLoading: roleLoading } = useRoleGuard([
    ...ADMIN_PORTAL_ROLES,
    'VENDOR',
    'SPORTS_VENDOR',
  ]);
  const { canViewFinance, isLoading: accessLoading } = useVendorAccess();

  useEffect(() => {
    if (roleLoading || accessLoading || !authorized) return;
    if (!canViewFinance) {
      secureLog.security('UNAUTHORIZED_VENDOR_FINANCE_ACCESS', {});
      Alert.alert('Access Denied', 'Vendor finance and Khata are restricted to owners and accountants.');
      router.replace('/vendor/tabs/dashboard');
    }
  }, [roleLoading, accessLoading, authorized, canViewFinance, router]);

  if (roleLoading || accessLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (!authorized || !canViewFinance) return null;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="khata" />
      <Stack.Screen name="reports" />
    </Stack>
  );
}
