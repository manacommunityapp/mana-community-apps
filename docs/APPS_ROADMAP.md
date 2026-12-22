# Apps roadmap

The seven apps in the [README](../README.md) are the ones we ship. This page covers
the apps we may add later, and the things that should stay inside an existing app.

Screen counts are files under `packages/shared/app/<folder>/`, not counting `_layout.tsx`.
"Today" is what `packages/shared/platform/apps.json` ships as of 22 Dec 2026.

## Apps to add later

### 8. Mana Manage (committee, facility managers, helpdesk)

- **Code it would use:** `admin` (11 screens), `admin-role` (13, including gate tablets,
  gate reviews, doctors, health partners, technicians, helpdesk and approvals), `helpdesk`, `maintenance` (generator, water), `inventory`,
  `projects`, `governance`, `iot` and `meter`.
- **For now:** keep it as a Manage workspace inside Community. Presidents,
  secretaries and treasurers are usually residents too, so they switch workspaces
  instead of installing a second app.
- **Today:** Community ships all of these folders. Committee, facility-manager,
  helpdesk, finance and accountant roles open `/admin-role/tabs/dashboard` from the
  workspace switcher. Platform-level admin screens are already excluded (see
  Super Admin below).
- **Make it a separate app when:** we sign a property-management company that runs
  several societies with its own facility team.

### 9. Mana Workforce (employees, managers, HR)

- **Code it would use:** `hrm` (25 screens: attendance, punch, leave, approvals,
  expenses, payslips, shifts, timesheets, compliance, forecasting and more), plus the
  server's `hrm`, `staffpayroll` and `guardpayroll` packages.
- **For now:** field workers get attendance and payslips through Field. Office
  staff use an employee workspace in Community.
- **Today:**
  - Field ships `hrm/punch` (selfie and location check-in), `hrm/attendance`,
    `hrm/leaves`, `hrm/apply-leave`, `hrm/payslips`, `hrm/shifts` and `hrm/profile`,
    plus `ops/attendance` (the society staff shift clock).
  - Community ships the rest of `hrm` except `analytics`, `compliance`,
    `forecasting` and `integrations`. The `STAFF` role opens the Staff Portal at
    `/hrm/attendance`.
- **Make it a separate app when:** we sell HRM to companies outside Mana societies.

## Things that should not become apps

| Thing | Where it lives | Today |
|---|---|---|
| Gate kiosk | A device mode in Gate | `access/kiosk` ships in Gate and is excluded from Community. |
| Clubhouse counter | A device mode in Gate or Partner | Not built. `clubhouse` (1 screen) is resident-facing and ships only in Community. |
| Lobby displays | A device mode in Gate or Partner | Not built. |
| Super Admin (tenant set-up, permissions, accounting close, GST and Tally, platform monitoring) | The web app, `mana-community-app` | Community excludes `admin/roles`, `admin/assign-role`, `admin/audit-logs`, `admin/bulk-upload`, `admin/community-settings`, `admin/privacy`, `automation` and the `finance/accounting*`, `tally-*`, `statutory-tax` and `tds-challan` screens. |
| Mana Buddy (AI), Emergency, Pay/Wallet | Shared features used across the apps | See [Shared features](#shared-features). |
| Personal tools: `mkit` calculators, personal finance, trips, commute | Community | Community only. |

Each device mode needs a locked-down tablet, not its own app. Gate tablets already
work this way: an admin approves each tablet once in Community > Security > Gate
tablets (see [GATE_PILOT.md](GATE_PILOT.md)).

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

1. **No clubhouse-counter or lobby-display mode yet.** Both would follow the gate
   tablet pattern: a locked-down device approved by an admin.

Closed:

- Field now ships the HR check-in (`hrm/punch`) with its own home tile and
  `expo-camera`.
- Personal SOS now ships in Field, Partner, Sports and Education (see [Shared features](#shared-features)).
