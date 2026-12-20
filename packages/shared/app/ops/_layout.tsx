import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useRoleGuard } from '@/hooks/useRoleGuard';
import { ADMIN_PORTAL_ROLES, GUARD_ROLES } from '@/constants/permissions';
import { COLORS } from '@/constants/config';

export default function OpsLayout() {
  const { authorized, isLoading } = useRoleGuard([...ADMIN_PORTAL_ROLES, ...GUARD_ROLES]);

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
