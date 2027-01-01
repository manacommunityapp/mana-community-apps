# Mana Mobile — Playwright E2E Suite (All 10 Expo Apps)

Standalone Playwright scripts living directly inside the `mana-community-apps` mobile monorepo to test all **10 Expo apps** via Expo Web (`Pixel 7` mobile viewport), including role/RBAC gating, login negative modes (`401` / `429` / network), and the **Nod by n8n** `/nod` Agent & Trust Check flows.

## Layout

```text
playwright/
├── playwright.config.ts        # 12 projects: integrity, 10 apps, nod
├── tsconfig.json               # Strict TypeScript config for Playwright suite
├── fixtures/
│   ├── mobile-apps.ts          # Canonical registry for all 10 mobile apps
│   ├── mobile-backend.ts       # Stateful /api/** mock interceptor
│   ├── mobile-nod-mock.ts      # Stateful /api/nod/** mock (status, 202 pause, approve/reject)
│   └── mobile-web-server.ts    # Expo Web static exporter & SPA server (.cache/mobile-web/)
├── helpers/
│   └── auth.ts                 # Login, session bootstrap, console/pageerror & /nod helpers
└── tests/
    ├── 00-integrity.spec.ts    # Static parity: apps.json, generated routes, nodService, skills
    ├── 01-community.spec.ts    # Mana Community (resident feed, onboarding, /nod excluded)
    ├── 02-gate.spec.ts         # Mana Gate (guard dashboard, WrongApp denial, /nod)
    ├── 03-partner.spec.ts      # Mana Partner (vendor hub, 500 resilience, /nod)
    ├── 04-field.spec.ts        # Mana Field (workforce capabilities, MEMBER denial, /nod)
    ├── 05-sports.spec.ts       # Mana Sports (player vs organiser gating, /nod)
    ├── 06-education.spec.ts    # Mana Education (family hub, self-reg check, /nod)
    ├── 07-healthpro.spec.ts    # Mana Health Pro (doctor hub, MEMBER denial, non-diagnostic /nod)
    ├── 08-manage.spec.ts       # Mana Manage (admin hub, MEMBER denial, /nod 202 approval)
    ├── 09-workforce.spec.ts    # Mana Workforce (HR admin vs STAFF, MEMBER denial, /nod)
    ├── 10-platform.spec.ts     # Mana Control (SUPER_ADMIN-only gate, denial, /nod queue)
    └── 11-nod-cross-app.spec.ts# Cross-app Nod offline honesty, 202 pause, approve & reject
```

## Setup

Install `@playwright/test` and Chromium (once per machine or CI runner):

```sh
npm install -D @playwright/test
npx playwright install chromium
```

## Run Commands

```sh
# Fast static parity & Nod skill integrity checks (no browser export needed)
npm run e2e:integrity

# Full suite across all 10 mobile apps + Nod cross-app checks
npm run e2e

# Single app project
npm run e2e:community
npm run e2e:gate
npm run e2e:partner
npm run e2e:field
npm run e2e:sports
npm run e2e:education
npm run e2e:healthpro
npm run e2e:manage
npm run e2e:workforce
npm run e2e:platform
npm run e2e:nod

# List all discovered tests
npm run e2e:list
```

## Environment Variables

- `MANA_REBUILD_MOBILE_WEB=1` — Force fresh `expo export --platform web` instead of reusing `.cache/mobile-web/<appId>`.
- `MANA_NOD_AUTOMATION_ROOT` — Optional override path to `mana-community-automation` for validating `nod/skills/*/SKILL.md` in `00-integrity.spec.ts`.
- `CI=1` — Enables 1 retry and non-interactive Expo export.

## Relationship to Centralized QA Suite

Native Android/iOS Maestro flows (`mobile/maestro/flows/`) and cross-repo nightly QA orchestration remain in `mana-community-automation`. This `playwright/` directory lets mobile developers run fast, app-scoped Playwright E2E checks directly inside the mobile repo.
