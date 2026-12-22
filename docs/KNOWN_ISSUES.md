# Known issues carried over

The split moved screens without changing how they behave. These defects came from
the original app and should be fixed before the app named is released. Found by
reading the code; not reproduced on a device.

| App | Issue | Where |
|---|---|---|
| Gate | Approving a new walk-in visitor needs a connection (it notifies the resident); finding visitors by phone while offline searches only today's visitor list saved on the tablet | `app/guard/tabs/scan.tsx`, `services/gateVisitors.ts` |
| Health | Lab packages and home-care stay empty for a society until its admin verifies a local lab or home-care partner and links their Partner account; resident Health Vault self-upload stores photos via `/media/upload` and `POST /health/records` | `app/health/records/index.tsx`, `app/admin-role/health-partners.tsx`, `app/vendor/health-orders.tsx` |
| Health | About 35 health addresses on the server make their data up: hospitals, radiology, blood bank, bed availability, ABHA, insurance claims, surgery, mental health, dental, OPD queue, prescriptions, refills and Mana Gold. Several pretend to succeed (an invented claim number, Gold shown active without payment, a named care buddy with a phone number). No app calls them | backend `HealthDomainService` |
| Health | Video consultations are unavailable until a video service is integrated (fake room and dead `meet.manacommunity.in` link removed) | `app/health/appointments/video-room.tsx`, `app/health/care-journey/index.tsx` |
| Health | A started appointment refund waits as pending, as room bookings do; nothing yet sends it to the payment provider | backend `UnifiedPaymentOrderService.initiateRefund` |
| Community | Recurring plans can only be listed, paused and cancelled: nothing creates new ones, and the background job making invisible bookings has been retired | `app/home-services/plans.tsx`, backend `HsRecurringPlanService` |
| All | Notifications only reach phones whose app has been updated to say which app it is, or older installs, which get them all | `services/profileService.ts` |

## Not yet built for the new apps

- **Roles:** Gate, Field and Health Pro restrict who can sign in using assigned
  roles plus backend-resolved workforce/clinical memberships
  (`/api/v1/workforce/access/me`, allowing drivers, technicians, Fresh delivery
  staff and verified doctors without needing a resident account or `VENDOR` role).
  Partner keeps `allowedRoles: null` while sub-routes guard by vendor/staff
  capability (`VENDOR_OWNER`, `VENDOR_MANAGER`, `VENDOR_ACCOUNTANT` for finance;
  operational staff for Fresh workflows).
- **Partner:** suppliers now have their own side of procurement under Society
  procurement (requests for quotes, quotes, auctions, purchase orders); the
  society's buyer screens stay in Community for admins. Open items are in
  [`notes/PENDING.md`](notes/PENDING.md).
- **Sign-up:** Sports and Education share the app-aware registration screen
  without flat/tower fields; Partner registers business accounts (`userType: VENDOR`);
  Gate, Field and Health Pro disable public self-registration and show invite-only
  guidance (`app/auth/register.tsx`, `app/auth/login.tsx`).
- **Navigation:** Sports, Education and Health Pro top-level shells open on a menu
  (`HubScreen`); Partner (`/home`: `Today · Orders · Catalog · Earnings · Team`,
  plus `/vendor/tabs`) and Field (`/home`: `Duty · Jobs · Route · Proof · Earnings`)
  now use custom 5-tab navigation shells (`apps/partner/app/home`, `apps/field/app/home`).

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
- **Fresh deliveries:** drivers see only deliveries of a vendor they are staff of, with the real address and cash to collect. Vendors never receive the customer's code, and need it to mark a delivery done. Failed deliveries are recorded and refunded once. Changing a delivery also failed on the real database before (a JSON column was mapped as text).
- **Health appointments:** the doctor list was made up and booking called addresses that do not exist. Admins now add doctors, set hours, verify their registration and link their login (Profile > Doctors). Residents request a real free slot at the doctor's fee; the doctor confirms and completes it. A doctor's reads of their list go to the health access log, and calendar entries use Indian time. No database change is needed.
- **Health, removed because they were not real:** the "Consult Now" queue, appointment reminders, doctor reviews and ratings, the allergy field on family profiles, and the provider screen's slots, rates, queries and staff tabs.
- **Fresh refunds:** a vendor's failed delivery refunds only that vendor's share, cash on delivery refunds nothing, and the order becomes delivered or partly delivered with its last delivery.
- **Refunds everywhere:** every refund failed on the real database (an enum column was written as text). Food and Fresh refunds now save.
- **Notifications:** each app tells the server which app a push token is for (backend migration V724). Technicians are told of new and cancelled jobs in Field; residents of accepted, started, finished and cancelled jobs and appointments in Community; doctors of new and cancelled requests in Health Pro. Tapping one opens the right screen.
- **Database enums:** documents, the audit journal, cold chain, recurring baskets and the older home services tables could not be saved or searched on the real database (22 columns are Postgres enums the server wrote as text). All now save and search. No database change is needed.
- **Commerce QR:** an order's handover QR is now random and shown only to the buyer; it was the order number with a prefix, which the seller knows. Backend migration V725 replaces the old codes.
- **Health refunds:** cancelling a paid appointment, by the resident or the doctor, starts its refund; a payment that arrives after cancelling is refunded too. If the refund cannot start, the appointment is not cancelled.
- **Older home services API removed:** its bookings, packages, quality, payouts, ratings and workers endpoints had no community checks and anyone signed in could add records; no app used them. Only a resident's own recurring plans remain (list, pause, cancel). The Workers screen now lists the society's verified technicians from the current API.
- **Technician photos:** the resident sees the before and after photos of their own job on its tracking screen; other residents still cannot open them.
- **Fresh wrong codes:** five wrong codes lock a delivery for 15 minutes, then the driver can try again; the office can still close it. Backend migration V726.
- **Packing manifest:** lists the vendor's own deliveries still to be packed, with address, slot and items, instead of asking for a made-up vendor.
- **Starting screen:** sign-in and the role switcher use one rule: a person with a staff or admin role starts in that portal if the app has it, otherwise in the app's home.
- **Privacy screens:** data-rights requests, the deletion request, data export and settings now use the server's real addresses and read its replies. Residents can see who has read their health records (new `/privacy/health-access-log`). Consent names match the server's purposes.
- **Gate tab badges:** show the real number of visitors expected and incidents not yet resolved, refreshed every minute; no badge when the count cannot be loaded.
- **Gate, lost tablet:** blocking a tablet now also signs out the guard who last used it, everywhere. Backend migration V727.
- **Daily Help:** the screen's entry and exit buttons could never work (the server takes staff gate entries only from gate staff, and the app sent the resident's own user number as the staff ID). It now says arrivals are recorded at the gate and links to My Help.
- **Health emergency:** its SOS button said "dispatched" without sending anything, and the callback form only waited. Both now reach the server; if the SOS fails, the resident is told plainly and offered 108. Emergency contacts are the society's own.
- **Health sections:** camps, camp registration, the benefits summary, care journeys and the family's records use the server's real addresses. The records screen no longer invents share links, access tokens or encryption claims, and no longer pretends an upload was saved. Lab booking no longer confirms a collection nobody will make, and the server no longer names a made-up phlebotomist.
- **Gate lookups:** pass codes, OTPs and phone numbers are looked up only within the guard's own society, so another society's visitor with the same 6-digit OTP can no longer be found or get in the way.
- **Refused offline entries:** when the refusal was about the pass's status (let in on an expired pass, left without a recorded entry, entry arriving after the exit), the office can record what really happened from Gate entries to review. Suspect tablets and replays stay refused.
- **Offline gate:** a visitor's 6-digit OTP now works offline from a signed list sent with the tablet's pass list (older apps ignore it). Denying a visitor offline is saved on the tablet and sent when it is back online.
- **New gate tablets need approval:** a new tablet waits until an admin approves it in Security > Gate tablets, matching the code the tablet shows; until then it gets no key, no pass list and cannot record entries. Tablets already registered keep working. For the pilot, approve each gate tablet once after the guard first signs in on it.
- **Found by the real-database rehearsal and fixed:** a resident's "export my data" always failed (its audit entry was written inside a read-only transaction); approving, rejecting or denying a visitor failed when building the reply (the record was read after the session was cleared); a guard could not deny a visitor who was already approved, and the app's Deny button called the resident's reject; an entry made offline for a pass denied meanwhile was silently marked as done.
- **Visitor invites:** a resident's Deny on an approved invite now cancels it (it called reject, which refuses approved passes). Expired and cancelled invites show under history instead of as upcoming visitors with buttons that could not work.
- **Health consent:** the health screens asked for HEALTHCARE_DATA, which the server's consent list does not accept, so they could never open; they now ask for HEALTH_RECORDS, which the server added to its list.
- **Offline visitor photos:** photos captured while offline are stored on the tablet and uploaded once the check-in syncs (`services/gateCheckIn.ts`, `services/backgroundSync.ts`).
- **Guard idle lock:** after 30 minutes in the background, Mana Gate locks locally (`BiometricLockModal`) instead of signing out, so guards unlock offline with their 4-digit PIN or device lock for up to 24 hours since last online sign-in (`hooks/useIdleTimeout.ts`, `components/gate/GuardPinSetupModal.tsx`).
- **Lab & home-care sections hidden until partner signs:** Health Hub, Care Journey, and Video Room hide Lab Packages and Home Care entry points when no partner/package is active (`app/health/index.tsx`, `app/health/labs/index.tsx`, `app/health/homecare/index.tsx`).
- **Kitchen Production uses Fresh vendor identity:** removed hardcoded `v-kitchen-01`; Kitchen Production loads and creates batches under the signed-in Fresh vendor's real `vmsVendorId` (`app/vendor/fresh/production.tsx`, backend `VendorProductionController` + migration `V728`).
- **Brought level with the live app (22 Dec):** its privacy service, Privacy screen, consent prompt and health record screens as merged on GitHub (#147, #149), including caregivers viewing records they were given access to, and its Expo package update (#148) across all app and shared packages.
- **Internal & Web-first routes excluded:** diagnostic/test routes (`forensics`, `recovery`, `intercom-matrix`) and the 28 `Web first` admin/accounting/bulk-ops routes are excluded from public Consumer/Gate app builds (`apps.json`), and links in shared hubs are hidden via `currentAppOwns(...)`.
- **Partner sub-role payout isolation & Settlements vendorId fix:** `evaluateVendorAccess` (`hooks/useVendorAccess.ts`) and `/api/v1/workforce/access/me` restrict `vendor/tabs/payments`, `vendor/settlements`, `vendor/analytics`, `vendor-finance/*`, and dashboard revenue KPIs to owners, managers, and accountants (`PACKING_STAFF` and `DELIVERY_STAFF` can access Fresh operations without seeing payouts). Removed the `'v1'` fallback in settlements and commerce analytics.
- **Offline queue context eviction:** `requestQueue.evictStaleForContext` and `pruneNonGatePendingForUser` (`services/requestQueue.ts`, `hooks/useAuth.ts`, `services/backgroundSync.ts`) invalidate stale non-gate mutations on sign-out and fail/evict queued items if workspace, community, or role authorization changes mid-session.
- **Partner & Field tab shells, app-aware sign-up, and iOS CI export:** Replaced `HubScreen` placeholders on `apps/partner/app/home` (`Today · Orders · Catalog · Earnings · Team`) and `apps/field/app/home` (`Duty · Jobs · Route · Proof · Earnings`), removed apartment/flat prompts for non-Community sign-up in `app/auth/register.tsx`, and added `build:check:ios` across all 7 app packages in `.github/workflows/validation.yml`.
