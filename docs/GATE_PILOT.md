# Mana Gate pilot plan

Two tablets at one society with two gates, for one week. Start on the dev server,
then repeat the first day on production.

## Already checked

- V722 applied twice on PostgreSQL 17 over tables made by V526, with old rows in place.
  The packaged server then started with the strict schema check that production uses.
- The app's own gate code ran against that server: two tablets, two gates, two guards,
  an admin and a resident. Entry at one gate and exit at the other, offline entry and
  exit, one pass used at both gates, a shift change, and blocking a tablet all gave the
  right records.
- Not checked: a real tablet, the real camera, a real mobile network, or your data.

## 1. Before the pilot

1. Merge and deploy the server (`claude/gate-identity`) to dev. It includes V722.
   Wait for `/api/auth/login` to answer before touching the tablets.
2. In the society's settings, turn on the **Visitors** module. While it is off, the
   server drops every gate permission and guards see "You do not have permission".
3. Give each guard their own account with the `GUARD` role in that society. Entries are
   recorded under the account that is signed in, so do not share one.
4. Have one admin with the `ADMIN`, `COMMUNITY_ADMIN` or `VISITORS_ADMIN` role, or the
   "Manage Guards" permission.
5. Build the apps (see "Builds" below). Put Mana Gate on two Android tablets, and the
   new Community app on the admin's phone.
6. On each tablet: set the time to automatic, turn off battery saving for Mana Gate,
   and allow the camera.

## 2. Set up each tablet (about 5 minutes)

1. Sign in as a guard. The dashboard shows "No gate set" and the tablet's code.
2. The admin opens Community > Security > Gate tablets, finds the code and sets the gate.
3. Leave Mana Gate and come back. The warning goes and the bar at the top is green.

## 3. First day, with both gates staffed

| # | Do this | Expect |
|---|---|---|
| 1 | Admit a visitor at gate A, let them out at gate B | The record shows gate A in, gate B out, and the right guards |
| 2 | Turn off Wi-Fi and mobile data on tablet A. Scan a pass, admit, check out | The bar turns amber and counts "2 to send" |
| 3 | Turn the network back on | The count clears within a minute; times match the clock |
| 4 | With both tablets offline, admit the same pass at both gates, then reconnect | The second entry appears in Community > Security > Gate entries to review |
| 5 | Offline, force-close Mana Gate and reopen it | Still signed in, and unsent entries are still counted |
| 6 | Guard 1 leaves an entry unsent and signs out. Once online, guard 2 signs in and syncs. Then guard 1 signs in | Both entries are recorded, each under its own guard |
| 7 | Block tablet B from the admin's phone | Tablet B shows only "This tablet is blocked" after its next sync. Unblock it afterwards |
| 8 | Scan a group invite | It opens Gate tools, not a visitor check-in |

## 4. During the week

- Each evening, the admin clears "Gate entries to review" and notes anything unexpected.
- Compare a handful of records with the paper register, if the gate keeps one.
- Keep the paper register going all week, as the fallback.

**Success:** no visitor missing from the records, every record at the right gate, and
every item in the review list explained.

**Stop and go back to paper if:** a valid visitor is refused at a gate while online, or
an entry disappears from a tablet without reaching the server.

## 5. Going back

- **Tablets:** use the previous app or the paper register. Let each tablet send its saved
  entries first; removing the app deletes them.
- **Server:** the deploy script restores the previous version if the new one fails to
  start. V722 only adds columns and an index, so the older server can run with it.

## Know before you start

- A tablet can admit visitors offline for up to 4 hours after it last connected. Exits
  are always allowed.
- After 30 minutes in the background the app locks locally; guards unlock offline using their 4-digit PIN (set on first sign-in or in Profile > Offline Unlock PIN) or device lock, for up to 24 hours since last online sign-in.
- Offline, guards cannot ask a resident for approval or look up a visitor by phone.
- The remaining issues are in `KNOWN_ISSUES.md`.

## Builds

`preview` builds use the dev server and `production` builds use manacommunityhub.com.
These steps need your Expo account and have not been tried:

1. This folder is not its own Git repository yet. EAS uploads from Git, so make it one
   first.
2. In `apps/gate`, run `eas init` once to create the Mana Gate project, then add its ID
   as `easProjectId` for `gate` in `packages/shared/platform/apps.json`.
3. In `apps/gate`, run `eas build --platform android --profile preview`. This gives an
   APK to install on the tablets. Do the same in `apps/community` for the admin's phone.
   It replaces the Community app already installed there.

Push notifications will not reach Mana Gate until `com.manacommunity.gate` is added to
Firebase. The pilot does not need them.
