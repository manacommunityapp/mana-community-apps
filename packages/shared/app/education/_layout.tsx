import { Stack } from 'expo-router';
import { COLORS } from '@/constants/config';

export default function EducationLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }} />;
}
