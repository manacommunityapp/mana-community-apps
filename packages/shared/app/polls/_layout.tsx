import { Stack } from 'expo-router';
import { useModuleGuard } from '@/hooks/useRoleGuard';

export default function PollsLayout() {
  useModuleGuard('POLLS');

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
      <Stack.Screen name="create" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
