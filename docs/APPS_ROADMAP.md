# Apps roadmap

The [README](../README.md) lists the nine apps. This page covers Mana Manage and
Mana Workforce, added on 22 Dec 2026, and the things that should stay inside an
existing app.

Screen counts are files under `packages/shared/app/<folder>/`, not counting `_layout.tsx`.
"Today" is what `packages/shared/platform/apps.json` ships as of 22 Dec 2026.

## Mana Manage and Mana Workforce

### 8. Mana Manage (committee, facility managers, helpdesk)

- **App:** `apps/manage` (`com.manacommunity.manage`), 66 screens. Ships `admin`,
  `admin-role` (13, including gate tablets, gate reviews, doctors, health partners,
  technicians, helpdesk and approvals), `helpdesk`, `maintenance` (generator, water),
  `amc`, `inventory`, `projects`, `governance`, `iot` and `meter`. The platform-admin
  `admin/*` screens stay on the web, as in Community.
- **Who can sign in:** admin, society admin, estate manager, moderator, committee,
  facility manager, helpdesk, finance, accountant, view-only admin, visitors admin and
  feed moderator roles. Residents, staff and guards see the wrong-app page.
- **Home:** a hub with 12 tiles (dashboard, approvals, helpdesk, members,
  announcements, finance, security, maintenance, inventory, projects, meters,
  governance), each limited to the roles that use it.
- **Community too:** presidents, secretaries and treasurers are usually residents, so
  Community keeps the same screens in its Manage workspace. Manage is for a
  property-management company that runs several societies with its own facility team.

### 9. Mana Workforce (employees, managers, HR)

- **App:** `apps/workforce` (`com.manacommunity.workforce`), 45 screens. Ships all of
  `hrm` (25 screens, including `analytics`, `compliance`, `forecasting` and
  `integrations`, which Community leaves out) and `ops/attendance`. The server side is
  `hrm`, `staffpayroll` and `guardpayroll`.
- **Who can sign in:** `STAFF` and `CASHIER`, admins, estate and facility managers,
  and anyone with an HRM employee record. The server reports that record as
  workforce capabilities (`/api/v1/workforce/access/me`): `HR_EMPLOYEE` for an active
  or on-notice employee, plus `HR_ADMIN`, `HR_MANAGER` or `HR_LINE_MANAGER` for their
  HRM roles. So an office employee with no platform staff role can still sign in.
- **Home:** a hub with nine self-service tiles (check in, attendance, leaves, shifts,
  timesheets, payslips, expenses, tasks, HR profile) and five manager tiles (HR
  dashboard, approvals, analytics, compliance, forecasting) for HR admins, HR and line
  managers and society admins. The HRM API still checks each organisation's roles.
- **Field and Community too:** field workers keep attendance, leave and payslips in
  Field, and Community keeps its Staff Portal. Workforce is the app to sell HRM to
  companies outside Mana societies.

## Things that should not become apps

| Thing | Where it lives | Today |
|---|---|---|
| Gate kiosk | A device mode in Gate | `access/kiosk` ships in Gate and is excluded from Community. |
| Clubhouse counter | A device mode in Gate | `device-mode/counter`. See [Device modes](#device-modes). |
| Lobby displays | A device mode in Gate | `lobby-display`. See [Device modes](#device-modes). |
| Super Admin (tenant set-up, permissions, accounting close, GST and Tally, platform monitoring) | The web app, `mana-community-app` | Community excludes `admin/roles`, `admin/assign-role`, `admin/audit-logs`, `admin/bulk-upload`, `admin/community-settings`, `admin/privacy`, `automation` and the `finance/accounting*`, `tally-*`, `statutory-tax` and `tds-challan` screens. |
| Mana Buddy (AI), Emergency, Pay/Wallet | Shared features used across the apps | See [Shared features](#shared-features). |
| Personal tools: `mkit` calculators, personal finance, trips, commute | Community | Community only. |

Each device mode needs a locked-down tablet, not its own app. Gate tablets already
work this way: an admin approves each tablet once in Community > Security > Gate
tablets (see [GATE_PILOT.md](GATE_PILOT.md)).

## Device modes

Mana Gate can also run as the clubhouse counter or a lobby display. Guards still land on
the gate dashboard; society admins, facility managers and staff who sign in to Gate land
on **Set up this tablet** (`/device-mode`), and guards reach it from Profile > Tablet mode.

| Mode | Who sets it up | What it does | How it signs in |
|---|---|---|---|
| Clubhouse counter (`device-mode/counter`) | Admins, facility managers, bookings admins, managers, staff, guards | Today's clubhouse bookings, check-in and check-out by booking code or QR, guest-pass scans, and charging a flat's tab | Whoever is on duty signs in with their own account, as at the gate. What they can do still depends on their role: checking bookings in needs Manage Resources or Manage Gate (admins, facility and bookings admins, guards); staff can scan guest passes. |
| Lobby display (`lobby-display`) | Admins, estate and facility managers, secretary, president, managers | Society-wide notices (published, for everyone, not one tower or group) and upcoming events, with a clock. Keeps the screen on, pages through notices every 12 seconds and refreshes every minute | Signed out. It proves itself with a secret it got at registration (`X-Device-Id`, `X-Device-Secret`), so an unattended tablet never holds a staff session |

**Setting one up**

1. Sign in to Mana Gate on the tablet, open Set up this tablet, choose the mode and name it
   (for example, "Tower A lobby"). The tablet shows a six-character code.
2. An admin opens Community or Manage > Security > Clubhouse and lobby tablets, checks the
   code and taps Approve.
3. A lobby display: tap **Sign out and start the display**. It shows content as soon as it
   is approved. To stop it, hold the top bar for three seconds.

Re-registering a tablet gives it a new secret and needs approval again, so knowing a
device id is not enough to take over an approved display. Blocking a tablet takes effect
at its next check: within a minute for a display, a few minutes for a counter.

The server side is `CommunityDeviceController` (`/api/v1/devices`, migration V734) in
mana-community-service. The counter uses the existing booking-gate and clubhouse
turnstile endpoints.

**Charging a flat's tab.** The counter finds the flat by tower and number, then either
sends the charge to the resident's phone (they approve it in Community > Clubhouse) or
takes the flat's 4-digit tab PIN. Residents set that PIN themselves in Community >
Clubhouse; until they do, PIN charges are refused. Only the flat's own residents can
approve a charge, set the PIN, or see and bill its tab and guest passes.

Pin the tablet to the app with Android screen pinning or a kiosk launcher; the app
doesn't lock the device itself.

## Shared features

| Feature | Ships in | Why |
|---|---|---|
| Personal SOS: `healthguard/sos`, `contacts`, `profile` | Community, Field, Partner, Sports, Education | It belongs to the person, not the flat: a countdown, then their own emergency contacts and nearby responders in their society, plus quick-call numbers. Each app has Emergency SOS, Emergency contacts and Medical profile tiles. |
| Society SOS: `emergency` | Community | Alerts security for the resident's flat. |
| HealthGuard hub, ambulance, wearables: `healthguard` | Community | Resident health services. Health Pro ships the responder side (`healthguard/responder`, `incidents`). |
| Mana Buddy: `ai-chat` | Community | Its tools and suggestions are about the society: dues, amenities, visitor passes, bylaws. |
| Wallet: `wallet` | Community | It is the society balance and links to Community's pay screens. |
| Payments: `payments` | Community, Sports | Sports registration fees. |

Gate doesn't get personal SOS: its tablets are shared devices, and guards are the
ones responding.

SOS alerts go only to responders in the caller's own society; someone with no
society (a vendor, say) alerts their emergency contacts only. That needs
mana-community-service#487 deployed.

## Gaps against this plan

None open.

Closed:

- Field now ships the HR check-in (`hrm/punch`) with its own home tile and
  `expo-camera`.
- Personal SOS now ships in Field, Partner, Sports and Education (see [Shared features](#shared-features)).
- Clubhouse counter and lobby display device modes in Gate (see [Device modes](#device-modes)).
