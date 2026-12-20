# Sports module: mobile behavior and flows

This guide describes the mobile Sports module as implemented in Expo Router. The screens use authenticated community APIs; empty lists mean the API returned no records (or a service fallback returned an empty list), and do not represent demo fixtures.

## Entry and navigation

- The **Sports** tab (`/tabs/sports`) redirects to the Sports Hub (`/sports`). The Hub is also linked from Discover and the home feed.
- The `/sports` and `/sports-ops` route layouts apply `useModuleGuard('SPORTS')`, including direct links into nested screens. Role checks separately gate scoring and sports administration actions.
- The Hub provides quick links to tournaments, the match schedule, standings, rankings, My Teams, auctions, trainers, court bookings, and registrations.
- Pull to refresh reloads the Hub’s match, tournament, player, facility, registration, leaderboard, and dashboard queries. Live match data also refreshes periodically and subscribes to WebSocket score events when a live match exists.

## Resident journeys

### Find an event and register

1. From the Hub, choose a sport chip or open **Tournaments** (`/sports/tournaments`). The list can be filtered by sport and registration/lifecycle status.
2. Open a tournament (`/sports/tournament/:id`) to review its categories, announcements, gallery, timeline, standings, matches, and bracket where data exists.
3. Register from an open event using the registration modal. Select an event/category, provide the required participant or team details, and submit. The Hub and **My Registrations** (`/sports/registrations`) reflect the API registration state after refresh.
4. If tournament registration requires a squad, open the tournament’s team-registration action. `/sports/create-team?tournamentId=:id` requires that tournament context, team name, and at least one selected resident. The submitted team is pending organizer review; **My Teams** (`/sports/my-teams`) is where residents review, leave, or dissolve teams.

The tournament list’s **My Teams** button links directly to My Teams. It must not open the team-registration form without a tournament ID.

### Follow matches and results

1. The Hub highlights the current live match or the next scheduled match. Open **Schedule** (`/sports/matches`) to filter by sport, date, and status.
2. Open a match (`/sports/match/:id`) to view the sport-specific scoreboard, schedule/venue, and event commentary. Live scores are updated by the match subscription and the screen’s live-score hook.
3. Match detail links to photos, cricket scorecards, post-match ratings, race results for athletics/swimming, sharing, and (for authorized scorers) quick or fullscreen scoring and stream management.
4. Match results and standings are read from tournament/match APIs. The bracket shows scheduled rounds only when the API supplies matches; it must not invent teams or fixtures for an empty draw.

### Book a sports facility

1. Choose **Book Court** or a facility card on the Hub. The bookings page (`/sports/facility/my-bookings`) lists the resident’s bookings and provides a path to available courts.
2. Select a facility (`/sports/facility/:id`), date, and available time slots. Review the selection and confirm the booking.
3. A full slot can offer a waitlist action. Residents can return to My Bookings to review or cancel a booking.

## Staff journeys

- Sports admin/referee roles enter `/sports-admin`. The dashboard links to match/tournament lists, analytics, auctions, and sports operations.
- A staff member opens a match and uses the quick sheet or fullscreen scorer. Cricket supports ball-by-ball scoring; other supported sports use generic score/period actions. The scorer claims a lease before writing, and live clients receive updates through the match event stream.
- Sports operations are grouped under `/sports-ops` (open play, waitlists, coaching packages, subscriptions, deposits, ratings, referees, sponsors, and merchandise). These screens depend on the corresponding sports-ops API routes.

## Data and behavior boundaries

- Tournament registration state, team approval, facility availability, booking confirmation, waitlist position, match scores, standings, and player statistics are server-owned. The UI can only show durable state after the API accepts and returns the operation.
- Resident and sports admin service failure fallbacks return empty collections rather than synthetic match, tournament, venue, or analytics data. The admin dashboard displays dashes and an unavailable notice when its stats endpoint fails; analytics sections explain when the server has no data for a metric.
- The tournament bracket shows an explicit empty state when no matches are returned; it does not invent teams or fixtures.
- Some secondary screens (including admin analytics) have incomplete live-data coverage. Confirm each endpoint’s backend contract and persistence before relying on those metrics.
- External integrations such as CricHeroes profiles, streaming providers, and commute rides are optional enrichments and can be unavailable without blocking core registration, match viewing, or court-booking journeys.

## Route map

| Journey | Main routes |
|---|---|
| Hub and discovery | `/sports`, `/sports/tournaments`, `/sports/registrations` |
| Teams | `/sports/my-teams`, `/sports/create-team?tournamentId=:id` |
| Tournament details | `/sports/tournament/:id`, `/sports/tournament/leaderboard`, `/sports/tournament/announcements` |
| Fixtures and results | `/sports/matches`, `/sports/match/:id`, `/sports/leaderboard`, `/sports/rankings` |
| Scoring | `/sports/match/:id/score`, `/sports/match/score/:id`, `/sports/scorecard/:id`, `/sports/race/score/:id` |
| Facilities | `/sports/facility/my-bookings`, `/sports/facility/:id` |
| Staff | `/sports-admin`, `/sports-ops` |
