import { deepLinkService } from '@/services/deepLinkService';

const SAFE_FALLBACK = '/tabs/feed';

/**
 * Expo Router native-intent hook: every URL that opens the app from outside is
 * funnelled through the single deep-link allowlist in `deepLinkService`.
 *
 * In-app `router.push()` calls do not pass through here, so privileged screens
 * remain reachable for authorised users while external links can only open the
 * explicitly allowed surfaces (payment callbacks, SOS, visitor passes, chat,
 * event pages).
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (!path || typeof path !== 'string') return SAFE_FALLBACK;

  try {
    // Expo hands us a bare pathname when the app is opened by a notification or
    // an internal intent rather than a scheme URL.
    if (path.startsWith('/')) {
      const [rawPathname, query] = path.split('?');
      const resolved = deepLinkService.resolveInternalRoute(rawPathname, {});
      return query ? `${resolved}?${query}` : resolved;
    }

    // Full URL (custom scheme or universal link).
    const parsed = deepLinkService.parseDeepLink(path);
    if (!parsed) return SAFE_FALLBACK;

    // `path` intentionally excludes the query string; re-attach it so callbacks
    // like `/payment/success?orderId=...` keep their parameters.
    const query = new URLSearchParams(parsed.params).toString();
    return query ? `${parsed.path}?${query}` : parsed.path;
  } catch {
    return SAFE_FALLBACK;
  }
}
