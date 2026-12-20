import { Stack } from 'expo-router';
import { t } from '@/utils/i18n';

export default function ChildSecurityLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('childExit.title'), headerBackTitle: '' }} />
    </Stack>
  );
}
