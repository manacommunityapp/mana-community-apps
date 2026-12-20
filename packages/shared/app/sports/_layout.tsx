import { Stack } from 'expo-router';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useModuleGuard } from '@/hooks/useRoleGuard';

export default function SportsLayout() {
  useModuleGuard('SPORTS');

  return (
    <ErrorBoundary fallbackTitle="Sports module error">
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="tournaments" />
      <Stack.Screen name="tournament" />
      <Stack.Screen name="matches" />
      <Stack.Screen name="match" />
      <Stack.Screen name="registrations" />
      <Stack.Screen name="my-teams" />
      <Stack.Screen name="create-team" options={{ presentation: 'modal' }} />
      <Stack.Screen name="scorecard" />
      <Stack.Screen name="leaderboard" />
      <Stack.Screen name="rankings" />
      <Stack.Screen name="challenge" />
      <Stack.Screen name="player" />
      <Stack.Screen name="photos" />
      <Stack.Screen name="rate" />
      <Stack.Screen name="trainers" />
      <Stack.Screen name="trainer" />
      <Stack.Screen name="stream" />
      <Stack.Screen name="auction" />
      <Stack.Screen name="facility" />
    </Stack>
    </ErrorBoundary>
  );
}
