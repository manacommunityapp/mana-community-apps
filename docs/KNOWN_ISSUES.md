# Known issues carried over

The split moved screens without changing how they behave. These defects came from
the original app and should be fixed before the app named is released. Found by
reading the code; not reproduced on a device.

| App | Issue | Where |
|---|---|---|
| Community | Staff self check-in always records "Main Gate"; it runs on their own phone, so there is no tablet to take a gate from | `app/daily-help/index.tsx` |
| Gate | Any guard login can register a new tablet or fetch the key of one whose code it knows, so tablet identity stops mistakes and lost tablets, not a determined insider | backend `GateOfflineSecurityService` |
| Gate | Blocking a tablet does not sign its guard out; change that guard's password too | backend `GateTabletService` |
| Gate | OTP and phone lookup search every community, then refuse another community's match, which can hide the right one | backend `VisitorPassService` |
| Gate | Reviewing a refused entry does not correct the visitor record; an admin cannot record the missed entry or exit | `app/admin-role/gate-reviews.tsx` |
| Gate | A guard is signed out after the app spends 30 minutes in the background, and cannot sign back in while offline | `hooks/useIdleTimeout.ts` |
| Gate | No photo is taken offline; denying, walk-in approval and OTPs need a connection | `app/guard/tabs/scan.tsx` |
| Gate | The tab badges always show 4 visitors and 2 incidents | `app/guard/tabs/_layout.tsx` |
| Field, Partner | Delivery list falls back to vendor 1, and list positions stand in for missing IDs | `app/vendor/fresh/delivery-run.tsx` |
| Field, Partner | No ownership check found on the Fresh status update, which can also mark an order delivered without the OTP | backend `FreshFulfilmentController` |
| Health Pro | Providers can't confirm or complete an appointment | `app/health/provider/index.tsx` |
| All | Push registration doesn't say which app the token belongs to | `services/profileService.ts` and backend |
| Community | Video consultations open meet.manacommunity.in, which does not exist | `app/health/care-journey/index.tsx` |
| Community | Technicians are not notified of new jobs, nor residents when one is accepted | backend `HomeServiceBookingService` |
| Community | The resident cannot see the technician's photos; only the technician and the office can | backend `FileStorageController` |
| Community | Home Services > Workers and Recurring Plans call server addresses that do not exist | `services/homeServicesService.ts` |
| Community | Most of the Privacy screens (data requests, health log, settings, export) read server replies wrongly or call missing addresses | `services/privacyService.ts` |
| Community | Two role helpers choose different default roles | `platform/AppRoot.tsx`, `hooks/useRoleSwitcher.ts` |

## Not yet built for the new apps

- **Roles:** only Gate restricts who can sign in. Field has no driver, delivery or
  technician role to check, so it relies on the server. Its delivery screen still
  needs a vendor role.
- **Partner:** procurement supplier screens stay in Community because they are
  limited to admins.
- **Sign-up:** Partner, Field, Sports and Education reuse resident registration.
- **Navigation:** Field, Sports, Education and Health Pro open on a simple menu,
  not the tab bars proposed in the strategy.

## Fixed

- **Gate, offline approval:** only used when the server cannot be reached; checks status, dates, community and reuse (`services/gateCheckIn.ts`).
- **Gate, gate name:** an admin sets each tablet's gate in Community, under Security > Gate tablets. The server records that gate and the signed-in guard. Needs backend migration V722 (`services/gateIdentity.ts`).
- **Gate, offline:** Scan, Visitors and Walk-in share one path for entry and exit (`services/gateCheckIn.ts`, `services/gateVisitors.ts`). Entries stay queued until the server answers, with the right Indian time. Every guard screen shows connection, unsent entries and pass list age (`components/gate/GateStatusBar.tsx`).
- **Gate, check-in buttons:** approved passes now have one on Visitors, and Walk-in records the entry instead of approving the pass again.
- **Gate, SOS:** a failed alert says it was not sent.
- **Gate, server checks:** offline entries must be signed by a registered, unblocked tablet. Late entries from an earlier shift are accepted. Passes from another community are refused.
- **Gate, lost tablet:** an admin can block it in Security > Gate tablets; it then loses its saved passes and key. The key is kept in secure storage (`services/gateKeyStore.ts`).
- **Gate, group invites:** scanning one opens Gate tools instead of offering a visitor check-in.
- **Gate, refused entries:** admins review them in Community under Security > Gate entries to review (`app/admin-role/gate-reviews.tsx`). Guards cannot.
- **All apps, server address:** builds pointed at api.manacommunity.in, a domain that no longer exists. Preview builds now use dev.manacommunityhub.com and production builds manacommunityhub.com. The live app repository has the same fix.
- **Home Services:** admins add technicians, verify them and link their login (Profile > Home service technicians). Technicians see their own jobs and accept, start and complete them with the resident's PIN and photos. Residents see real status and a real PIN, and the chosen day and time are booked. Needs backend migration V723.
