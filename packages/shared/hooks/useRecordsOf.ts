import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';

/** Whose health records a screen shows: the signed-in user's, or a patient's who made them a caregiver. */
export function useRecordsOf() {
  const { patientId, patientName } = useLocalSearchParams<{ patientId?: string; patientName?: string }>();
  const userId = useAuth(s => s.user?.id);
  const asCaregiver = Boolean(patientId);
  return { patientId: asCaregiver ? Number(patientId) : userId, asCaregiver, patientName };
}
