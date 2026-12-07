# Implementation Plan: Overblik, spring runden over, historik og meget data

**Branch**: `main` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-overblik-og-historik/spec.md`

## Summary

Fire rettelser oven på 002 og 003:

- **Spring over på ethvert trin** (FR-001, FR-002): `skip` lukker runden som `skipped` med begrundelse, nulstiller ikke-tjekkede ændringer og lader `carryOver` flytte resten ind i den aktive runde, nu eller når den åbner (research §1).
- **Historik** (FR-003–FR-005): Øjebliksbillede ved hver lukning i `review_round.summary`, ét sted (`closeRound` i `rounds.service`). `GET /rounds/{id}` får `history` med tidslinje, tal og rundens shows med aktuelle bemandingssvar. Historik-listen får sider og begrundelse.
- **Overblik** (FR-006, FR-007): Ny `GET /staffing/shows` (svar-matrix) genbruger bemandingens query og `member()`. Bemanding får tal for mine artister og fanen "Shows og svar"; Overblik får en bemandingsblok.
- **Meget data** (FR-008–FR-014): Sider på serveren for shows, freelancere, en freelancers shows, runder og svar-matrix; søgning på artister; vælgere, der søger på serveren; bemandingen i bidder; indekser.

## Technical Context

**Language/Version**: Node.js 26 (ES modules), React 19 + Vite

**Primary Dependencies**: Express 5, express-openapi-validator, pg (alle eksisterende). Ingen nye.

**Storage**: PostgreSQL 18, migrationer `017_round_skip_history.sql` og `018_list_indexes.sql`

**Testing**: `node:test` mod rigtig PostgreSQL (`make test`)

**Performance Goals**: Listesider under 1 sekund med 10.000 shows og 1.000 freelancere (SC-002)

**Scale/Scope**: 40–200 artister, 10.000+ shows over flere år, 500–1.000 freelancere, ca. 52 runder om året

## Constitution Check

| Princip | Hvordan planen overholder det |
|---------|-------------------------------|
| I. Processen må ikke hænge | En runde, der springes over, efterlader intet uden ansvarlig: ikke-tjekkede ændringer venter på koordinatoren, resten flytter ind i næste runde (FR-002) |
| I. Korrekthed | Kun ikke-tjekkede ændringer nulstilles, så der aldrig står to ventende ændringer af samme felt (research §1) |
| II. Genbrug og én kilde | `carryOver`, `evaluate`, `selectStaffing`, `member()`, `staffingRules` og `useList` genbruges. Sider er én hjælper i backend og én hook og én komponent i frontend. Lukning af en runde sker ét sted (`closeRound`) |
| III. Sikkerhed | Nye query-parametre og body valideres i `openapi.yaml`. Fritekst går som parameter med escapede `%` og `_`. Alle nye endpoints er `requireInternal` |
| IV. Små filer | Historikken i `rounds/history.js`, matrixen i `staffing/overview.service.js` (eller tilsvarende), frontendens nye flader i egne komponenter. Ingen fil over ca. 200 linjer |
| VI. Test | Tests for spring over (før og efter afsendelse, flytning, begrundelse), historikkens øjebliksbillede, sider og søgning, svar-filteret og permission-rækker |

Ingen overtrædelser.

## Project Structure

```text
backend/
├── migrations/017_round_skip_history.sql, 018_list_indexes.sql
├── openapi.yaml
├── src/repositories/paging.js           (ny: count(*) OVER () → { items, total })
├── src/repositories/rounds.js, roundCarryOver.js, shows.js, freelancers.js, artists.js, staffing.js
├── src/rounds/rounds.service.js, roundActions.service.js, history.js (ny), rounds.route.js
├── src/staffing/staffing.service.js, staffing.route.js
├── src/shows/shows.service.js, shows.route.js
├── src/users/freelancers.service.js, freelancers.route.js
└── test/roundSkip.test.js (ny), lists.test.js (ny), permissions.test.js
frontend/src/
├── usePaged.js (ny), components/Pager.jsx (ny), components/SearchField.jsx (ny)
├── pages/ShowsPage.jsx, FreelancersPage.jsx, FreelancerPage.jsx, FreelancerEditPage.jsx, ArtistsPage.jsx
├── pages/RoundPage.jsx, RoundHistoryPage.jsx, components/round/RoundRecord.jsx, components/round/RoundHistory*.jsx (ny)
├── pages/StaffingListPage.jsx, StaffingAnswersPage.jsx (ny), StaffingPage.jsx, OverviewPage.jsx
└── components/AddShowFreelancer.jsx, SetupMembers.jsx (vælgere, der søger på serveren)
```

**Structure Decision**: Samme tre lag og mapper som 001–003.
