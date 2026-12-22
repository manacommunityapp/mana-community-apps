import { useEffect } from 'react';
import { Alert, View, ActivityIndicator } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useVendorAccess } from '@/hooks/useVendorAccess';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { secureLog } from '@/security/secureLogger';

export default function VendorLayout() {
  const { user } = useAuth();
  const { canAccessPortal, isLoading } = useVendorAccess();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/auth/login');
      return;
    }
    if (!canAccessPortal) {
      secureLog.security('UNAUTHORIZED_VENDOR_ACCESS', {
        userId: user.id,
        role: user.role,
      });
      Alert.alert('Access Denied', 'You do not have permission to access this area.');
      router.replace('/tabs/feed');
    }
  }, [isLoading, user, canAccessPortal, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={VENDOR_COLORS.accent} size="large" />
      </View>
    );
  }

  if (!canAccessPortal) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}
