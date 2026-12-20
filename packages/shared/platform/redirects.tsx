import { Redirect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { currentApp, homeForRoles } from './currentApp';

/** `/`: AppRoot's auth guard moves signed-in users on from here. */
export function EntryRedirect() {
  return <Redirect href={currentApp.entry as never} />;
}

/**
 * Shared code sends users to `/tabs/feed` when it means "home". Apps without
 * the Community tabs mount this there instead.
 */
export function HomeRedirect() {
  const { isAuthenticated, isLoading, roles } = useAuth();
  if (isLoading) return null;
  return <Redirect href={(isAuthenticated ? homeForRoles(roles) : currentApp.entry) as never} />;
}

export default HomeRedirect;
