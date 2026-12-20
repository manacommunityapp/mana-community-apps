import { Alert } from 'react-native';
import { privacyService } from '@/services/privacyService';

/**
 * The server refuses a home service booking until the resident agrees to share their
 * details with technicians. Asks once; they can change it later under Privacy.
 */
export async function ensureSharingConsent(): Promise<boolean> {
  const consents = await privacyService.getConsents();
  if (consents.some((c) => c.purposeCode === 'THIRD_PARTY_SHARING' && c.action === 'GRANTED')) return true;

  const agreed = await new Promise<boolean>((resolve) => {
    Alert.alert(
      'Share your details with technicians?',
      'The technician will see your flat number and what you wrote about the job. You can change this under Privacy at any time.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Share and book', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
  if (agreed) await privacyService.grantConsent('THIRD_PARTY_SHARING');
  return agreed;
}
