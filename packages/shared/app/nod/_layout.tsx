import { Stack } from 'expo-router';
import { useAppTheme } from '@/context/ThemeContext';

export default function NodLayout() {
  const { palette } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: palette.text,
        headerStyle: { backgroundColor: palette.surface },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Nod Agent & Trust Checks' }} />
    </Stack>
  );
}
