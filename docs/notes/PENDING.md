# Pending work and notes

Last updated 22 Dec 2026. Covers this repository (`mana-community-apps`) and the
backend (`mana-community-service`). Fixed defects are listed in
[`../KNOWN_ISSUES.md`](../KNOWN_ISSUES.md); this file is what is still open and
what to know before release.

## 1. Needs you (not code)

| # | Item | Notes |
|---|---|---|
| 1 | Dev server | Service `develop` deploys to the dev server **automatically on every push** (GitHub Actions "Dev-Server", tests first). Migrations V722–V735 run there. Release the apps only after the server they use has these changes. Production (`main`/`prod.yml`) is separate and not done. |
| 2 | Expo builds of the 7 apps | Preview builds use `dev.manacommunityhub.com`. |
| 3 | Gate pilot | New gate tablets wait for admin approval: approve each tablet once in Community > Security > Gate tablets after the guard first signs in. See [`../GATE_PILOT.md`](../GATE_PILOT.md). |
| 4 | Cashfree sandbox keys | Needed to test payments and refunds end to end. Refunds are now really sent to Cashfree, so test them in sandbox first, and set the Cashfree refund webhook (REFUND_STATUS_WEBHOOK) to the server's webhook address. |
| 5 | Supplier and bus crew phone numbers | Suppliers (Partner > Society procurement) and school-bus drivers/attendants (Field > School bus) are recognised by mobile number. Add buses in Community > Profile > Management > School buses; the driver/attendant phone, and the supplier record's mobile, must be the number they sign in with. |
| 6 | Old repository | Archive the old mobile repository once the new apps are live. |

## 2. Decisions waiting on you

| # | Decision | Options / recommendation |
|---|---|---|
| 1 | Video consultations | 100ms recommended (Indian data centres, React Native SDK); Jitsi link as a stopgap. Needs an account and keys. |
| 2 | Production API address | Builds use `manacommunityhub.com`. Recommended: `api.manacommunityhub.com`, keeping the main domain for the website. Confirm domain ownership and TLS. |
| 3 | About 35 made-up health endpoints | Kept for later (your call, 13 Dec). No app calls them; they invent data. Remove or build properly. |
| 4 | ~~Two parcel systems~~ | Decided 22 Dec: merged into `parcel_record`. |

Decided (no action): committee admins do **not** see every property CRM lead (only ADMIN and MANAGER do); recurring home-service plans stay retired; a kitchen is a Fresh vendor; idle gate tablets lock with a PIN instead of signing out.

## 3. Engineering still open

| # | Item | Where | Status |
|---|---|---|---|
| 1 | ~~Awarding a reverse-auction bid creates no purchase order~~ | service `ProcurementHubController.awardAuctionBid` | Done: one order line at the bid total, items listed in its notes |
| 2 | ~~Guards' parcel list includes each parcel's pickup OTP~~ | service `parcel/`, `app/guard/tabs/parcels.tsx` | Done: only the resident sees the code; guards see "code issued" and type the code shown. Also fixed: the resident's code showed blank, the resident's Confirm Collection always failed, and a correct guard verify showed as an error |
| 3 | ~~Web school-bus page errors for residents~~ | web `SchoolBusView.tsx` | Done: shows who can see the list instead |
| 4 | ~~Merge the two parcel systems~~ | service `communityops/parcel`, migration V732 | Done: the office desk (web admin, Ops screens) now reads and writes the gate's parcels, so Package Room, My parcels, the guard list and the control-room counts all show every parcel. V732 copies existing office parcels across once; `parcel_log` is kept, unused. Old office parcel numbers change (links in old notifications open the Package Room). Migration renumbered to V733 (see note below) |
| 5 | ~~Refunds stopped at "pending"~~ (appointments, room bookings, admin refunds) | service `RefundDispatcher` | Done: after the cancellation is saved, a Cashfree refund is sent (the Cashfree refund webhook completes it) or Mana Pay is credited; unsent ones retry every 15 minutes, up to 10 tries. Migration V731. Manual/UPI-direct payments stay for the office. When the money is back, the appointment or room booking shows refunded (or partly refunded) |
| 6 | ~~School-bus location shared only while the screen is open~~ | `services/busLocationTask.ts` | Done: with "Allow all the time" location, Field keeps sharing during a trip (screen off, other apps) with a "School bus trip running" notification, until the trip is finished; otherwise it shares while the screen is open. App Store / Play review needs a note that background location is used only during school-bus trips |
| 7 | ~~Suppliers get no push for new RFQs or purchase orders~~ | service `ProcurementHubController` | Done: pushed to Partner when a request opens (invited suppliers, else the society's linked suppliers) and when a quote or auction bid wins |
| 8 | ~~`hrm/punch` not in Field~~ | `apps.json` | Done (`3392d72`) |
| 10 | ~~No way to add a school bus or set its crew's phones~~ | service `SchoolBusAdminController`, `app/admin-role/school-buses.tsx` | Done: admins add, edit and remove buses (removal blocked while children are on it) |
| 11 | ~~Web supplier portal could not submit a quote~~ | web `procurementSourcingService.ts` | Done: submits through the supplier endpoint |
| 12 | Live app (`mana-community-mobile`) checked against the 22 Dec server changes | live app | No new breakage. Its parcel bugs (blank pickup code, resident Confirm Collection fails, guard verify shows an error, guard logging loses the flat) are fixed on branch `claude/live-parcel-fixes` (`2729657`), not pushed yet |
| 13 | ~~Real-server rehearsal of the 22 Dec features~~ | local server on Postgres 17, schema validated | Done: school buses, supplier quotes/awards/auctions and the merged parcel flow pass end to end. It found and fixed: the office could never view quotes (session closed), suppliers added by the office had no society so saw no requests, the bus passenger list failed once a child was registered, and crew phones typed with spaces were not found (V735 stores digits only). Refunds were not rehearsed (need Cashfree sandbox keys) |
| 9 | Settings PIN: PINs set in Settings before 22 Dec were saved under a shared key and must be set again | `app/settings/security.tsx` | Note for release notes |

## 4. Recently added (22 Dec) — things to know

- **Migration numbers:** two V731 migrations reached `develop` a minute apart (refund dispatch and parcel status), which stopped every dev deploy. The refund one stays V731 (dev had applied it), the parcel status one is V732 and the parcel merge V733. It happened again with V734 (PR #490 `community_device` and the phone normalization), caught by the uniqueness tests before deploying; the phone one is V735. `ParcelStatusMigrationTest` runs only where Docker is available. Before adding a migration, pull `develop` and take the next free number; check CI after pushing.

- **Partner > Society procurement:** suppliers see requests for quotes open to them (invited, or in their society) without the society's budget, quote once per request before the deadline, withdraw an undecided quote, bid in reverse auctions (they see the lowest bid and their own rank; the society's maximum stays hidden) and confirm purchase orders. Endpoints: `/api/procurement-hub/supplier/*`. Migration V730 adds `supplier_profiles.owner_user_id`.
- **Field > School bus:** the driver or attendant starts a trip to school or home, the bus location is shared while it runs, and each child is marked boarded, dropped (or at school) or absent. Parents see it on their school-bus screen and get a push. Endpoints: `/api/school-bus/crew/*`.
- **Security fixes:** property CRM leads limited to their assigned agent; residents see and unlock only their own gate parcels; a bus's passenger list (children, stops, parents' phones) is limited to society staff and that bus's crew.
- **Gate parcels now work end to end:** guards' parcels are saved with flat and courier, appear under Pending, and reach the resident's Package Room.

## 5. Added 23 Dec — things to know

- **App calls that hit missing server addresses (fixed):** Khatabook, vendor bookings, CPOS CRM, HR self-service/compliance/analytics, sports challenges (were kept on one phone) and race heats, Bazaar (now on the market-stall API), domestic-staff gate entry by SMS code (V737). Sports challenges are V738.
- **Wellness:** goals, weekly trend, provider slots and booking (V741, one booking per slot); water and daily summary use `/wellness/water` and `/wellness/summary`.
- **Attendance (Truein-style):** face matching and the work zone already existed on the server. New: `GET /api/v1/hr/attendance/face-check`, a **Register my face** screen (needs BIOMETRIC consent) and a **Work zone** screen for admins. Face matching runs only when `mana.biometric.verifier.enabled` and a vision-service URL are set; until then selfies are stored but not compared. Staff who never register are not face-checked.
- **Events (Eventify-style):** organisers print attendee badges (PDF with each pass's QR) from the event admin; each sponsor stall gets a QR; attendees scan it and choose whether to share their phone (V742).
- **Group buying:** the pickup PIN for someone collecting on your behalf is now made and stored by the server (was made on the phone and never saved).
- **Split bill:** the old `/api/v1/split` was demo data and off in production. Replaced with real split bills (V743): the creator adds an optional UPI ID for per-person payment links and marks shares received; members are linked only to residents of the same society.
- **Still mock or switched off in production (needs a provider):** recharge, BBPS bills, FD, loans, gold, mutual funds, movies, flight booking. Video consults (100ms) and lab partners still open.
- **Still to build (no provider needed):** CRM "lost" stage and leases on the server, GST invoices for vendors, order status timeline (Zepto-style), vendor self-cancel for bazaar stalls.
