import type { EmergencyIncidentDto } from '@/types/healthguard';

/** Who an SOS goes to, or null when there is nobody and the person must phone. */
export function sosAudience(incident: Pick<EmergencyIncidentDto, 'staffAlerted' | 'alertsSent'> | null | undefined): string | null {
  const staff = incident?.staffAlerted ?? 0;
  const contacts = incident?.alertsSent ?? 0;
  const parts = [
    staff > 0 && `${staff} ${staff === 1 ? 'guard or admin' : 'guards and admins'}`,
    contacts > 0 && `${contacts} emergency contact${contacts === 1 ? '' : 's'}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' and ') : null;
}
