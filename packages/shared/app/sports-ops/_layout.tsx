import { Stack } from 'expo-router';
import { useModuleGuard } from '@/hooks/useRoleGuard';

export default function SportsOpsLayout() {
  useModuleGuard('SPORTS');

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Sports Operations' }} />
      <Stack.Screen name="subscriptions" options={{ title: 'Court Subscriptions' }} />
      <Stack.Screen name="open-play" options={{ title: 'Open Play' }} />
      <Stack.Screen name="ratings" options={{ title: 'Player Ratings' }} />
      <Stack.Screen name="coaching" options={{ title: 'Coaching Packages' }} />
    </Stack>
  );
}
