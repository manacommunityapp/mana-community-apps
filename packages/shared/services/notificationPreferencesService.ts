import api from './apiClient';
import type { NotificationPreferenceDto, NotificationPreferenceUpdateRequest } from '@/types/api';

const PATH = '/v1/me/notification-preferences';

export const notificationPreferencesService = {
  /** The caller's saved choices. A category and channel with no saved choice is on. */
  async getPreferences(): Promise<NotificationPreferenceDto[]> {
    const { data } = await api.get<(NotificationPreferenceDto & { enabled?: boolean })[]>(PATH);
    // Servers without the fix name the field "enabled".
    return (data ?? []).map((p) => ({ ...p, isEnabled: p.isEnabled ?? p.enabled ?? true }));
  },

  /** Saves each choice and returns the ones the server refused. */
  async save(changes: NotificationPreferenceUpdateRequest[]): Promise<NotificationPreferenceUpdateRequest[]> {
    const failed: NotificationPreferenceUpdateRequest[] = [];
    for (const change of changes) {
      try {
        await api.put(PATH, change);
      } catch {
        failed.push(change);
      }
    }
    return failed;
  },
};
