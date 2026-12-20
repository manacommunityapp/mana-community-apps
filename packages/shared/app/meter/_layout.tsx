import { Stack } from 'expo-router';

export default function MeterLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'My prepaid meter', headerBackTitle: '' }} />
    </Stack>
  );
}
