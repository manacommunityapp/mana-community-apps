import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useRoleGuard } from '@/hooks/useRoleGuard';
import { ADMIN_PORTAL_ROLES } from '@/constants/permissions';
import { COLORS } from '@/constants/config';

export default function InventoryLayout() {
  const { authorized, isLoading } = useRoleGuard([...ADMIN_PORTAL_ROLES]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (!authorized) return null;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="maintenance" />
      <Stack.Screen name="procurement" />
      <Stack.Screen name="audit" />
      <Stack.Screen name="[id]" options={{ presentation: 'card' }} />
    </Stack>
  );
}
