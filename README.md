# Mana Mobile

Nine installable apps built from one shared codebase.

| App | Folder | Identifier | For | Phase |
|---|---|---|---|---|
| Mana Community | `apps/community` | `com.manacommunity.mobile` (existing) | Residents, families, committee | P0 |
| Mana Gate | `apps/gate` | `com.manacommunity.gate` | Guards, clubhouse counter, lobby displays | P0 |
| Mana Partner | `apps/partner` | `com.manacommunity.partner` | Vendors, designers, merchants | P0 |
| Mana Field | `apps/field` | `com.manacommunity.field` | Drivers, delivery, technicians | P1 |
| Mana Sports | `apps/sports` | `com.manacommunity.sports` | Players, scorers, organisers | P2 |
| Mana Education | `apps/education` | `com.manacommunity.education` | Parents, students, teachers | P2 |
| Mana Health Pro | `apps/healthpro` | `com.manacommunity.healthpro` | Doctors, care teams | P2 |
| Mana Manage | `apps/manage` | `com.manacommunity.manage` | Committee, facility managers, helpdesk | P3 |
| Mana Workforce | `apps/workforce` | `com.manacommunity.workforce` | Employees, managers, HR | P3 |
| Mana Control | `apps/platform` | `com.manacommunity.platform` | `SUPER_ADMIN` on-call triage & approvals (biometric gate, 5 screens) | P4 |

Community keeps its admin, event-admin and sports-admin workspaces, so committee
members who are residents don't need Manage. [docs/APPS_ROADMAP.md](docs/APPS_ROADMAP.md)
covers what each app is for and what should stay inside an existing app.

## Run an app

```sh
npm install
npm run gate            # or community, partner, field, sports, education, healthpro, manage, workforce
npm run gate -- local   # use a Spring Boot backend on this machine
```

## Layout

```
apps/<app>/          Expo project: config, native packages, route files
packages/shared/     All screens, components, hooks and services
  app/               Screens, in the same layout as mana-community-mobile
  platform/          What makes one app differ from another
    apps.json        The registry: name, ids, roles, home, which screens it ships
tools/               Route generator, Expo config builder, link audit, start script
```

Files in `apps/<app>/app/` marked "Generated" are one-line re-exports. Change the
shared screen, not the route file.

## Common changes

**Move or add a screen.** Add the screen under `packages/shared/app/`, edit the
app's `include`/`exclude` in `apps.json`, then run `npm run routes`.

**Add an app.** Add an entry to `apps.json`, run `npm run apps:create`, then
`npm install`.

**Use a new native package in an app.** Add it to that app's `package.json`.
`npm run links` fails if an app uses a package it doesn't list.

## Links between apps

A link to a screen this app doesn't ship opens a page naming the app that has it,
with a button to open that app at its home screen. `npm run links` lists every such link.

## Checks

```sh
npm run routes:check   # route files match apps.json
npm run links          # cross-app links and missing packages
npm run typecheck
npm test
npm run build:check -w @mana/gate
npm run expo:check -w @mana/gate
```

## Before publishing

- Each new app needs its own EAS project. Put its ID in `apps.json` as
  `easProjectId`; push notifications don't work without it.
- All apps currently share Community's icon and splash image.
- `apps/community` uses the live app's identifier and EAS project, so a production
  build from here would update the live app.

See [docs/GATE_PILOT.md](docs/GATE_PILOT.md) for the Mana Gate pilot plan.

See [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) for defects carried over from the
original app.
