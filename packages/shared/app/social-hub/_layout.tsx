import { Stack } from 'expo-router';

export default function SocialHubLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="circles/[circleId]" />
    </Stack>
  );
}
