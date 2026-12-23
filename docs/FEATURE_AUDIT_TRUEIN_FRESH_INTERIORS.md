# Feature audit: Truein parity, Mana Fresh, Interiors marketplace

Checked 23 Dec 2026 against `develop` of mana-community-apps and mana-community-service.
Status uses the project's categories: **1** fully implemented and verified, **2** partially
implemented, **3** frontend only, **4** backend only, **5** API integrated but business flow
incomplete, **6** mock/static data only, **7** not implemented, **8** implemented but insecure
or unreliable, **9** cannot be verified from the code.

Nothing here was run on a device or against a live server, so nothing is rated **1**. "Wired"
means the app calls an endpoint that exists on the server with matching paths and verbs
(checked by script for every call in the files listed).

## 1. Truein (time and attendance) vs Mana Workforce / HRM

Truein's own pages (truein.com/feature-list, /workforce-management-software) list: face and
selfie clock-in, shared kiosks, supervisor punch, polygon geofences, offline punches, AI
"TimeGuard" anomaly flags, 70+ attendance policies, shifts and rosters, leave with multi-level
approval, overtime rules, timesheets and job costing, contract agencies (headcount limits, agency
supervisors, invoice reconciliation), multi-site dashboards, payroll export and API, and live GPS
tracking. Truein does not advertise Indian statutory reports (PF, ESI, Contract Labour registers).

| Truein feature | Where it is in Mana | Status |
|---|---|---|
| Face clock-in with liveness | `hrm/punch`, `hrm/face-setup`; server `VisionServiceBiometricVerifier` → `mana-community-vision-service` | **8**. The vision service's "embedding" is a hand-made gradient histogram with brightness/sharpness rules for liveness, not a face-recognition model. It cannot reliably tell two people apart. Off by default (server refuses with 503 until configured). |
| Selfie + geofence at punch | `hrm/punch`, `hrm/work-zone`; `AttendanceZoneController`, `AttendanceGeofence` | Wired; circle and polygon zones. **2** until face matching is real. |
| Shared kiosk, offline punches | Gate `access/kiosk`; `/turnstiles/kiosk-attendance`, `/turnstiles/sync-offline-punches` | Wired. Same face-matching caveat (**8**). |
| Offline punch on the employee's phone | — | **7**. `hrm/punch` needs a connection. |
| Supervisor punch (clock a worker in from the supervisor's phone) | — | **7** |
| TimeGuard anomaly flags | `HrTimeGuardController`, `TimeGuardEvaluatorService`; web `AiTimeGuardDashboard` | Wired on web; no mobile screen. **2** |
| Shifts, rosters, swaps | `hrm/shifts`; `HrShiftController`, `HrShiftSwapController` | Wired. **2**: no rotating-pattern or bulk-roster builder on mobile. |
| Leave, comp-off, two-level approval | `hrm/leaves`, `apply-leave`, `approvals`; `HrLeaveController` (`l2-approve`, `comp-off`) | Wired |
| Attendance policies (grace, half-day, late) | `HrShift`, `HrAttendanceService` | **2**: a few rules on the shift, not a policy engine; overtime approval exists, multipliers do not. |
| Timesheets | `hrm/timesheets`; `HrTimesheetController` | Wired. **2**: no job/cost-code split. |
| Contract agencies and workers | `HrContractorController` (agencies, workers, face enrol, billing) | **4**: no screen in the apps or the web app. Agency supervisors, headcount caps and invoice reconciliation are not there. |
| Payroll, payslips, statutory | `hrm/payslips`, tax declaration; `HrPayrollController` (statutory payroll merged in service #496) | Wired. Ahead of Truein on Indian statutory payroll. |
| Payroll export / API | `/attendance/organizations/{org}/export` | **2**: export exists; no per-system connector. |
| Live GPS tracking during shift | — (only the school-bus trip shares location) | **7** |
| Multi-site dashboard | `HrAnalyticsController`; `hrm/analytics` | Wired. **2**: by organisation, not per site. |

**Biggest gaps, in order:** a real face-recognition model in the vision service (or a provider
such as AWS Rekognition or Azure Face) before face attendance is relied on; contractor-agency
screens (the backend exists); supervisor punch; offline punch on the phone.

## 2. Mana Fresh

Every endpoint the Fresh screens call exists on the server (55 calls checked). Screens hold no
mock data.

| Feature | Screens | Status |
|---|---|---|
| Storefront: serviceability, catalogue, cart, delivery fee and minimum order | `fresh/index` | Wired |
| Pay by wallet (Mana Pay) or cash on delivery | `fresh/index` → `FreshOrderRouterService` | Wired: wallet debited at checkout; COD confirmed with `COD_PENDING`. |
| Pay by card / UPI | `fresh/index` | Was **5**: the app raised a Razorpay order and then only showed an alert ("requires the native Razorpay SDK build"). **Fixed in this change:** opens the shared checkout (`/payments/checkout`, Cashfree, priced by the server), and a paid order is confirmed. |
| Orders: list, cancel, substitution offers | `fresh/index` | Wired |
| Fresh subscriptions (create, pause, resume, cancel) | `fresh/index`; `FreshSubscriptionSchedulerService` (05:00 daily) | **5**: the daily run debits the wallet; with too little balance the delivery is skipped and only logged, and the resident is not told. |
| Fresh Kitchen products, add to daily basket | `fresh-kitchen/index` | Wired |
| Daily basket: list, pause, resume, delete, delivery pass with OTP | `daily-basket/index`; `DailyBasketService` | **5**: order is paid from the wallet; if the balance is short it is left `PENDING_PAYMENT` and the screen never says so or offers a top-up. Cut-off and out-for-delivery notifications are sent. |
| Doorstep scan and OTP handover | `daily-basket/scanner` (Community, Field) | Wired |
| Wellness basket: plans, clusters, weekly menu, swaps | `wellness-basket/*` | Wired |
| Wellness basket: subscribe | `wellness-basket/plan-builder` | **5**: the server refuses until Cashfree subscriptions are configured; plan prices are fixed in code (₹77 / ₹108). |
| Vendor: production batches, QC release, packing list, delivery run with OTP and failure | Partner `vendor/fresh/*`, Field `delivery-run` | Wired |
| Grocery hub | `grocery/index` | Navigation only |

**Next for Fresh:** tell the resident when a subscription delivery or daily-basket order is
skipped or unpaid for low balance, with a top-up button; configure Cashfree subscriptions for the
wellness basket (or charge it like the daily basket).

## 3. Interiors marketplace

All 39 calls from `interiors/*` and `interiorsMarketplaceService` match
`InteriorMarketplaceController` (`/api/service-platform/interiors`). It is a full marketplace:
inspirations, designer search and shortlists, project requests and invitations, quotes with line
items, site visits, change requests, milestone payment schedule, materials (BOQ) ordering,
reviews; and for designers (Partner) leads, site visits, quotes, work orders and credential
upload. Admins review credentials on the web (`interiorsService`).

| Feature | Status |
|---|---|
| Resident flow: brief → designers → quotes → site visit → project | Wired |
| Milestone payments | Wired; authorisation is verified with Cashfree/Razorpay on the server. **2**: "release" records a payout reference entered by hand; nothing pays the designer automatically. |
| Payment environment | Was **8** for testing: the screen forced Cashfree production, so sandbox keys failed. **Fixed:** sandbox when the app id is a test id. |
| Materials (BOQ) order | Was **5**: the order was created but never paid, and a failure was shown as "BOQ catalog products synced". **Fixed:** opens the shared checkout; failures are reported. |
| Finding it | Was only on the Discover tab. **Fixed:** "Interiors & Renovation" on the Services screen. |
| Designer credentials (Partner) | Was unreachable (no link to `interiors/credentials`). **Fixed:** button on the designer workspace. |

## What this change does

- `app/payments/checkout.tsx`: shared checkout for any server-priced record (referenceType,
  referenceId), with Cashfree sandbox/production chosen from the app id.
- Mana Fresh card/UPI orders and Interiors materials orders use it.
- Interiors: Services entry, credentials link, sandbox-aware milestone payment, honest errors.
- Server (mana-community-service): a successful payment on a pending commerce order now confirms
  it, as the Razorpay verify path already did (`ModulePaymentConfirmationListener`).
