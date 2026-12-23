import { Redirect } from 'expo-router';

/**
 * Notification preferences live in Settings → Notifications, which reads and saves them on the server
 * (/me/notification-preferences). This older screen called addresses the server does not have.
 */
export default function NotificationPreferencesRedirect() {
  return <Redirect href="/settings/notifications" />;
}
