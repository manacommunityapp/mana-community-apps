import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { backgroundSync } from '@/services/backgroundSync';
import { tokenStore } from '@/services/apiClient';
import { useAuth } from '@/hooks/useAuth';
import { secureLog } from '@/security';

const TASK_NAME = 'mana-offline-queue-sync';

// Expo TaskManager requires task definitions at module scope so the native
// background runtime can discover them before the router mounts.
TaskManager.defineTask(TASK_NAME, async () => {
  try {
    let user = useAuth.getState().user;
    if (!user?.id) {
      const cachedProfile = await tokenStore.getCachedProfile();
      if (!cachedProfile) return BackgroundTask.BackgroundTaskResult.Success;
      try {
        user = JSON.parse(cachedProfile);
      } catch {
        secureLog.warn('[BackgroundSync] Cached profile is invalid; skipping background sync');
        return BackgroundTask.BackgroundTaskResult.Success;
      }
      if (!user?.id) return BackgroundTask.BackgroundTaskResult.Success;
      useAuth.getState().updateUser(user);
    }

    const result = await backgroundSync.run();
    return result.failed > 0
      ? BackgroundTask.BackgroundTaskResult.Failed
      : BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    secureLog.warn('[BackgroundSync] Native background task failed', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundSyncTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;

    const isRegistered = await TaskManager.isTaskRegisteredAsync(TASK_NAME);
    if (!isRegistered) {
      await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 15 });
    }
  } catch (error) {
    // The task is best-effort: foreground and network-restoration sync remain
    // available if the OS or Expo Go does not support background execution.
    secureLog.warn('[BackgroundSync] Could not register native background task', error);
  }
}
