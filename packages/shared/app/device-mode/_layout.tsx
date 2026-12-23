import { Stack } from 'expo-router';
import { COLORS } from '@/constants/config';

export default function DeviceModeLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="counter" />
    </Stack>
  );
}
