# Mana mobile suite: UI/UX and Stitch handoff

## Purpose and audit scope

This brief covers the mobile workspace in this folder and its shared UI source in `../packages/shared/`. The suite contains ten Expo Router apps. Each app gets a generated route surface from the shared package, so a reusable design system should be defined once and then applied to the app-specific workflows.

This is a React Native project. There are no CSS stylesheets to hand to Stitch: screens are styled with React Native `StyleSheet` and shared TypeScript constants. Treat Stitch output as the visual specification and component/state reference that engineers translate into those styles.

The generated app route folders contain 1,102 non-layout `.tsx` routes in total. These counts include flow, detail, settings, and support routes, not just top-level pages.

The companion [complete route inventory](STITCH_ROUTE_INVENTORY.md) lists every current route URL by app for a screen-by-screen coverage check.

For a delivery-specific flow covering order packing, AWB/package scanning, printing, courier handover, gate intake, and resident proof, see [the Meesho-inspired delivery workflow handoff](DELIVERY_WORKFLOW_MEESHO_REFERENCE.md).

| App | Routes | Main user |
|---|---:|---|
| Mana Community | 595 | Residents, families, committee members |
| Mana Gate | 64 | Guards, security teams, clubhouse staff, lobby displays |
| Mana Partner | 65 | Vendors, service providers, merchants |
| Mana Field | 46 | Drivers, delivery staff, technicians |
| Mana Sports | 87 | Players, scorers, organisers |
| Mana Education | 31 | Parents, students, teachers |
| Mana Health Pro | 31 | Doctors and care teams |
| Mana Manage | 102 | Committee and facility operations |
| Mana Workforce | 55 | Employees, supervisors, HR |
| Mana Control | 26 | Super-admin on-call staff |

The repository README says “Nine installable apps,” while the registry and app folders contain ten entries including Mana Control. Resolve that copy in the product docs and keep the design handoff aligned with the ten actual apps.

## Existing visual language in code

The intended foundation is a light lavender-white canvas with cobalt actions, deep navy text, white cards, rounded corners, and low-contrast borders. Outfit is loaded for headings and large numbers; DM Sans is loaded for body text, labels, and metadata.

| Token | Current value / scale | Use |
|---|---|---|
| Brand primary | `#004AC6` | Main action, selected state, links |
| Primary deep | `#003EA8` | Pressed or stronger brand state |
| Primary tint | `#DBE1FF` | Selected chip, icon tile, soft highlight |
| App background | `#FAF8FF` | Main canvas |
| Alternate surface | `#F2F3FF` | Grouped section or subtle container |
| Surface | `#FFFFFF` | Cards, sheets, inputs |
| Border | `#E2E7FF` | Hairline divider and card border |
| Main text | `#131B2E` | Page title and primary content |
| Secondary text | `#434655` | Supporting copy |
| Muted text | `#737686` | Metadata and quiet labels |
| Success | `#006247` | Completed or approved |
| Warning | `#855300` | Attention required |
| Error | `#BA1A1A` | Failed or destructive state |
| Type sizes | 11, 13, 15, 16, 18, 20, 24, 28 px | Small metadata to page display |
| Spacing | 4, 8, 12, 16, 20, 24, 32 px | 4 px base rhythm |
| Radius | 4, 8, 12, 16, 20, 28 px, pill | Inputs through hero cards |

There is a dark palette in `constants/theme.ts`, using midnight backgrounds (`#06081A` to `#0B0F2E`), indigo-blue actions, and high-contrast light text. Guard screens have a cyan accent, vendor screens purple, sports administration emerald, and event administration violet. Those are useful domain accents, but should not replace shared semantic colors for success, warning, and danger.

The source already uses a number of good mobile patterns: safe-area layouts, card-based dashboards, metric tiles, icon-led shortcuts, search and filter chips, QR/pass views, bottom navigation, offline/sync screens, and role-specific operations. The community shell has Home, Discover, Pay, Bookings, and Profile tabs; Pay and Bookings can be hidden when a community does not have those modules.

## Main design gaps for Stitch to address

1. **Theme consistency:** a persisted light/dark `ThemeContext` exists, but only 22 shared screen/component files consume `useAppTheme`. Many screens use static constants or local hex values, and the root stack background is hard-coded. Design a real light and dark token set, then use it consistently across every app and state.
2. **Too many local style decisions:** shared spacing, type, radius, and shadow constants exist, yet many screens define their own styles. Specify a small reusable component set and require every screen to use the same scale.
3. **App identity:** the apps currently share Community’s app icon and splash asset. Give each app a recognizable app mark and accent while preserving one Mana family look.
4. **Role and density differences:** resident discovery, guard scanning, vendor order work, and admin review have different task pressure. Use app-specific hierarchy and density rather than cloning one generic dashboard everywhere.
5. **Operational states:** show loading, empty, error/retry, offline, stale data, pending approval, permission denied, success, and destructive confirmation states as first-class screens. Offline sync and connectivity matter across the suite.
6. **Accessibility and touch:** use readable text, clear focus/selection, 44–48 px minimum hit areas, text labels alongside icons, accessible contrast, and status indicators that do not rely on color alone.
7. **Long forms and lists:** establish consistent field labels, helper/error text, keyboard-safe scrolling, sticky primary actions, filters, list rows, bulk-selection states, and clear empty results.
8. **Responsive operations:** most screens are phone-first, but Gate includes counter/lobby device modes and Control/Manage workflows can benefit from tablets. Specify compact phone layouts and wider tablet layouts, including a split-pane option where queues and details must be viewed together.

The code search found no CSS files. It found 722 files defining `StyleSheet.create`, 739 files containing raw hex colors, and 22 files using the dynamic theme hook across shared screens/components. These are signals of style duplication, not a judgment of each individual screen.

## Shared design system to ask Stitch for

### Foundations

- Keep the shared Mana visual anchor: lavender-white surfaces, cobalt primary actions, Outfit display type, and DM Sans interface text.
- Use an 8 px layout rhythm with the existing 4 px micro-step. Set page gutters to 16 px on phones and 24 px on wider devices.
- Use one page title style, one section heading style, one body scale, one metadata scale, and consistent numeric styles. Avoid tiny all-caps labels as the only way to convey meaning.
- Prefer flat white cards with a fine border and very light elevation. Reserve gradients and stronger shadows for one dashboard hero, major call to action, or focused feature state.
- Use consistent icon boxes, status badges, dividers, input heights, bottom sheets, and button shapes. Define primary, secondary, quiet, danger, and loading button states.
- Build semantic status colors with accessible foreground/background pairs. Always include a word or icon with a status color.
- Include a light and dark version of every common component. Respect system text scaling and safe-area insets.

### Reusable screen and component patterns

- **App shell:** safe-area top bar with title, community/account context, notifications, and a single right-side action; predictable bottom navigation for primary tasks.
- **Dashboard:** greeting/context, one high-priority task or alert, 2–4 key metrics, quick actions, then recent activity. Avoid stacking many equally loud cards above the fold.
- **List or queue:** search/filter controls, visible count and sort, clear status, primary row action, timestamps, and empty/loading/error states. Use cards on phones and denser rows on tablets.
- **Form:** label above the field, helper or validation below, visible focus/error/disabled states, grouped sections, keyboard-aware scroll, and sticky save/submit action where appropriate.
- **Detail:** clear title and current status, primary action near the top, key facts grouped, then history/activity. Keep destructive actions separated and confirmed.
- **Money:** show the rupee amount as the strongest text, explain status and due date, group fee/tax/total, and keep payment confirmation and receipt states distinct.
- **QR/camera:** high-contrast camera frame, obvious torch/switch controls, explicit scan progress/result, manual fallback, and a readable offline/permission state.
- **Emergency:** make SOS and responder actions unmistakable, quick to reach, hard to trigger accidentally, and clear about whom the alert reaches and whether it was delivered.
- **Feedback:** use skeletons for first loads, compact inline progress for refreshes, useful retry copy, and confirmation messages tied to the action that just happened.

## App-by-app scope and design direction

| App | Current route families | Recommended visual emphasis and primary tasks |
|---|---|---|
| **Mana Community** | Feed, discovery/search, community directory, visitors/access, events and experiences, amenities, marketplace/bazaar, home services, food/grocery, governance/polls, payments/wallet/personal finance, mobility/trips/parking, wellness/health/safety, academy, sports, profile/settings. | Warm and welcoming resident hub. Put community context and today’s urgent item first; make visitor pass, pay, book, and report-help actions easy to find. Organize the very broad feature catalog into clear service categories and personalized shortcuts. Keep committee/admin workspaces distinct from resident browsing. |
| **Mana Gate** | Guard dashboard and walk-ins, visitor approvals, trusted/whitelist/watchlist, packages, intercom, access logs, CCTV, contractor crew, parking/ANPR, attendance, clubhouse counter, lobby display, sync. | High-contrast, rapid-action security console. Large scan/approve/reject controls, readable visitor identity and unit, clear pending/approved/denied states, timestamps, and minimal navigation depth. Provide a tablet/counter layout with a persistent scan or manual-entry action. |
| **Mana Partner** | Vendor home, catalog/products, bookings and orders, availability, team, vendor documents, experiences, interiors/jewellery/vehicle-care, earnings, khata, finance reports. | Business workspace. Lead with today’s orders, action-needed items, and payout status. Separate customer work from money tools. Make order detail, accept/decline, availability, product editing, and payout history visually consistent. Suggested accent: violet over the Mana foundation. |
| **Mana Field** | Jobs, route, proof of delivery/work, earnings, HR punch/attendance, leave, shifts, daily-basket scanning, bus crew, vendor provider deck, SOS. | One-handed work mode with strong outdoor legibility. Show current shift and next task, route/progress, one main job action, and offline status. Make proof capture, photo/signature, failed delivery, and job completion states explicit. Suggested accent: clear sky blue with amber reserved for attention. |
| **Mana Sports** | Player sports, teams, matches, tournaments, rankings, leaderboard, trainers, payments, sports administration and operations (coaching, deposits, officials, sponsors, subscriptions, waitlist, open play, merchandise), SOS. | Energetic but readable community sports identity. Lead with upcoming match/event and quick join/book actions. Use strong score hierarchy, team identity, bracket/fixture views, and clear payment/registration status. Keep player discovery and organiser tools in distinct workspaces. Suggested accent: emerald with restrained lime highlights. |
| **Mana Education** | Academy learning, teaching and admin; education hub, school bus, analytics, notifications/settings, safety contacts and SOS. | Family-safe, calm and encouraging. Separate parent, student, and teacher tasks by role; make bus status, learning progress, schedule, and announcements easy to scan. Use illustrations sparingly and keep safety actions visually unmistakable. Suggested accent: indigo-violet plus a warm learning highlight. |
| **Mana Health Pro** | Healthcare home, caregiver, credentials, diagnostics, referrals, follow-ups, incident response, analytics, notifications/settings. | Clinical clarity and privacy. Lead with cases requiring action, follow-up timing, and responder status. Use calm teal/mint as the product accent, neutral surfaces for clinical information, explicit consent and identity cues, and strong visual separation for urgent incidents. |
| **Mana Manage** | Admin roles/members/requests/audit/broadcasts; governance; academy admin; helpdesk; procurement and suppliers; inventory; maintenance; projects; meters/IoT; AMC; analytics. | Facility operations console. Group work into people, governance, service operations, assets, and finance/procurement. Put approvals and overdue work first; show owner, due date, impact, and next action on each work item. Use table-like density on tablets and card rows on phones. |
| **Mana Workforce** | Employee and HR dashboards; punch/face setup, attendance, shifts, leave, approvals, tasks, timesheets, payslips, expenses, tax, compliance, contractors, forecasting, performance, integrations. | Employee-first work hub with role-aware supervisor/HR tools. Make current shift, punch status, next task, leave balance, and payslip access easy to find. Separate employee self-service from manager queues. Provide clear privacy cues around face and location-dependent actions. |
| **Mana Control** | Platform dashboard, incidents, approvals, jobs, tenants, auth/onboarding, notifications/settings. | Quiet, high-confidence on-call console. Prioritize incident severity, age, owner, and next response; provide audit context before approve/reject; use compact, sortable queues and tablet split-view. Keep the biometric lock/access state prominent without making the whole UI dark or alarm-like. Suggested accent: midnight navy and cobalt, with danger/amber only for live status. |

### Suggested primary navigation

Design primary navigation around each app’s most frequent jobs, not around its full route tree. Keep no more than five primary destinations visible on a phone; move secondary tools into a clearly grouped “More” or workspace menu.

- Community: Home, Discover, Pay, Bookings, Profile.
- Gate: Queue, Scan, Activity, Parking, Profile; keep Scan as a persistent prominent action.
- Partner: Dashboard, Work, Catalog, Earnings, Profile.
- Field: Jobs, Route, Scan/Proof, Earnings, Profile.
- Sports: Home, Play, Events, Payments, Profile.
- Education: Home, Learning, Bus, Updates, Profile.
- Health Pro: Inbox, Patients, Incidents, Insights, Profile.
- Manage: Overview, Approvals, Operations, Finance, More.
- Workforce: Home, Punch, Schedule, Requests, Profile.
- Control: Alerts, Incidents, Approvals, Tenants, Profile.

Treat these as navigation recommendations. Preserve role permissions and feature availability from the existing registry when designing the final route destinations.

## Ready-to-paste Google Stitch master prompt

```text
Design a complete, coherent mobile UI/UX system for Mana, a suite of ten separate but related community operations apps: Mana Community, Mana Gate, Mana Partner, Mana Field, Mana Sports, Mana Education, Mana Health Pro, Mana Manage, Mana Workforce, and Mana Control.

The product is built for residents and families, security guards, vendors, field workers, sports players and organisers, school families and teachers, care teams, facility managers, HR, and platform on-call staff. Keep every app’s workflows and data boundaries distinct. Make each screen practical and production-ready rather than a generic marketing dashboard.

Shared brand foundation: lavender-white background (#FAF8FF), white surfaces, deep navy text (#131B2E), cobalt primary (#004AC6), soft cobalt tint (#DBE1FF), subtle lavender border (#E2E7FF), Outfit for display headings and important numbers, and DM Sans for body text and controls. Use a 4 px spacing base and an 8 px primary rhythm, 16 px phone gutters, rounded 8–20 px controls/cards, subtle borders, and restrained elevation. Use gradients only for a hero or a focused high-value action. Define accessible semantic success, warning, danger, and information colors. Keep the Mana family resemblance but give each app its own subtle accent and app mark: Community cobalt, Gate cyan/teal, Partner violet, Field sky blue, Sports emerald, Education indigo/violet, Health Pro teal/mint, Manage navy/cobalt, Workforce blue/teal, Control midnight/cobalt. Do not use a brand accent as a replacement for success/warning/error meaning.

Generate the shared foundations and reusable components first: app bar, primary/secondary/quiet/danger buttons, inputs, search/filter chips, cards, metric tiles, status badges, list rows, section headers, bottom navigation, bottom sheets, notification banners, empty/loading/error/offline states, QR/camera panel, charts, and confirmation dialogs. Include light and dark mode. Use clear hierarchy, readable text, minimum 44–48 px touch targets, visible focus/selected/disabled states, and text or icons in addition to status colors. Design phone-first and include wider tablet variants for Gate, Manage, and Control.

Every major workflow must show realistic initial, loading, empty, error/retry, offline or stale-data, pending, success, and permission-denied states where relevant. Forms need labels, helper/error text, keyboard-safe scrolling, and a clear submit action. Lists need search/filter/sort, counts, readable status, timestamps, and a clear next action. Money screens should use rupee formatting and separate amount, due date, fees, payment state, and receipt. Emergency and access screens need clear identity and delivery/decision feedback.

Design these app areas:
1. Mana Community: resident home/feed, discovery, visitor passes and approvals, events, amenity bookings, marketplace and services, community/social updates, bills/payments/wallet, mobility, wellness/health/safety, academy, sports, profile/settings. Surface a resident’s next useful action and urgent community notice without overwhelming the home screen.
2. Mana Gate: guard queue, visitor approval, QR/manual entry, watchlist/trusted lists, packages, intercom, access logs, contractor/attendance, parking/ANPR, clubhouse counter and lobby-display modes. Optimize for fast use, shared devices, large controls, clear audit details, and offline fallback.
3. Mana Partner: vendor onboarding/profile/documents, dashboard, orders/bookings, catalog, availability, team, earnings, khata, settlements and reports. Highlight actionable customer work and payout status.
4. Mana Field: shift, jobs, routes, proof capture, delivery scans, earnings, attendance/punch, shifts/leave, bus crew and SOS. Optimize for one-handed use and outdoor legibility.
5. Mana Sports: player discovery, teams, matches, tournaments, rankings, registrations/payments, and organiser tools for coaching, referees, sponsors, subscriptions, waitlists, open play and merchandise. Make score and event status easy to scan.
6. Mana Education: parent/student/teacher dashboard, academy learning/teaching, school bus status, announcements, analytics, safety contacts and SOS. Keep role-specific tasks clear and family-friendly.
7. Mana Health Pro: care team home, referrals, diagnostics, credentials, caregiver/follow-up work, incident response and analytics. Use calm clinical visuals, clear privacy/identity cues, and obvious urgent escalation.
8. Mana Manage: administration, roles/members/requests/audit, governance, helpdesk, procurement, suppliers, purchase orders, inventory, maintenance, projects, utilities/IoT and analytics. Prioritize approvals and overdue work, with owner, due date, impact and next action.
9. Mana Workforce: employee home, punch/attendance, shifts, leave, approvals, tasks, timesheets, payslips, expenses, tax, compliance, contractors and supervisor/HR views. Separate self-service from management queues.
10. Mana Control: platform alert dashboard, incidents, approvals, jobs and tenants. Prioritize severity, age, owner and response; include audit context and a tablet split-view option.

Suggested primary destinations: Community Home/Discover/Pay/Bookings/Profile; Gate Queue/Scan/Activity/Parking/Profile; Partner Dashboard/Work/Catalog/Earnings/Profile; Field Jobs/Route/Scan/Earnings/Profile; Sports Home/Play/Events/Payments/Profile; Education Home/Learning/Bus/Updates/Profile; Health Pro Inbox/Patients/Incidents/Insights/Profile; Manage Overview/Approvals/Operations/Finance/More; Workforce Home/Punch/Schedule/Requests/Profile; Control Alerts/Incidents/Approvals/Tenants/Profile. Keep each phone navigation to five primary destinations maximum and place less frequent tools in grouped secondary navigation.

Return a token sheet, component sheet, navigation model, and screen designs for each app’s key home, list/queue, detail, form, and confirmation flows. Use realistic sample content, consistent component behavior, and clear empty/error/offline states. Do not invent workflows outside the listed app scope. Make the result look like one well-designed Mana product family with purposeful differences for each job.
```

## Source references

- App registry and route inclusion: `../packages/shared/platform/apps.json`
- Full generated screen route list: `STITCH_ROUTE_INVENTORY.md`
- Shared palette, typography, spacing, radius, and shadows: `../packages/shared/constants/config.ts`
- Light/dark palette and theme definitions: `../packages/shared/constants/theme.ts`
- Theme provider: `../packages/shared/context/ThemeContext.tsx`
- Shared component families: `../packages/shared/components/`
- App purposes and app list: `../README.md`
- App split and product boundaries: `../docs/APPS_ROADMAP.md`
