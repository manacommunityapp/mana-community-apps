/**
 * Which app owns which screen. Shared by the route generator (Node) and the
 * app runtime, so the two can never disagree.
 */
/** Screens every app ships. */
const COMMON_ROUTES = ['auth', 'onboarding/pending', 'onboarding/verify', 'notifications', 'settings', 'profile/edit', 'sync'];

const matches = (rule, route) => rule === '*' || route === rule || route.startsWith(`${rule}/`);

/** `route` has no leading slash, query or trailing `/index`, e.g. `guard/tabs/scan`. */
function ownsRoute(app, route) {
  if (app.exclude.some((r) => matches(r, route))) return false;
  return [...COMMON_ROUTES, ...app.include].some((r) => matches(r, route));
}

module.exports = { COMMON_ROUTES, ownsRoute };
