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
| Mana Buddy (AI), Emergency, Pay/Wallet | Shared features used across the apps | `ai-chat`, `emergency`, `healthguard` and `wallet` ship only in Community; `payments` ships in Community and Sports. |
| Personal tools: `mkit` calculators, personal finance, trips, commute | Community | Community only. |

Each device mode needs a locked-down tablet, not its own app. Gate tablets already
work this way: an admin approves each tablet once in Community > Security > Gate
tablets (see [GATE_PILOT.md](GATE_PILOT.md)).

## Gaps against this plan

1. **Shared features are Community-only.** Field, Gate, Partner, Education and
   Health Pro don't ship Mana Buddy, Emergency or Wallet. Decide which apps get
   which before calling them shared.
2. **No clubhouse-counter or lobby-display mode yet.** Both would follow the gate
   tablet pattern: a locked-down device approved by an admin.

Closed: Field now ships the HR check-in (`hrm/punch`) with its own home tile and
`expo-camera`.
