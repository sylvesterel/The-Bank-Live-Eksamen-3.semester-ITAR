# Implementation Plan: Rettelser efter afklaringsmøde

**Branch**: `main` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-rettelser-efter-afklaring/spec.md`

## Summary

Fem tilføjelser, der næsten kun genbruger det, der findes:

- **Foldbare shows i bemandingen** (FR-001, FR-002): `StaffingShow` får en sammenfoldet række med dato, status og antal svar, talt fra de `members`, siden allerede henter. Kun frontend.
- **Periode og fravalg** (FR-003, FR-004): Én frontend-regel, `periods.js`, gør "2027", "Sommer 2027" og "Vinter 2027/28" til et datointerval. Svar-matrixen filtrerer allerede på `from` og `to`. `GET /shows` får de samme to parametre. Importens forhåndsvisning og bemandingen filtrerer de hentede rækker. Importen får ét flueben for alle viste (research §2).
- **Mærker** (FR-005): Én backend-regel, `shows/changeTags.js`, afleder `{ key, label }` af ændringerne. Showlister, freelancerens shows og mails bruger den (research §3).
- **Agentens melding** (FR-006, FR-007): Den eksisterende `missing_show` og `POST /missing-shows` åbnes for artistens agent. `GET /missing-shows?artistId=` viser meldingerne på artistsiden og i tjek-up'en (research §1).
- **Freelancer på tværs** (FR-008): Svar-matrixens `q` finder også freelancernes navne. `selectStaffing` giver hver freelancer `alsoOn` (andre artister med overlappende shows), så matrixen og bemandingen kan markere en dobbeltbooking (research §4).

## Technical Context

**Language/Version**: Node.js 26 (ES modules), React 19 + Vite

**Primary Dependencies**: Express 5, express-openapi-validator, pg (alle eksisterende). Ingen nye.

**Storage**: PostgreSQL 18. Ingen migration: alt nyt afledes af data, der findes.

**Testing**: `node:test` mod rigtig PostgreSQL (`make test`)

**Scale/Scope**: 40–200 artister, ca. 500 freelancere, op til et par hundrede kommende shows per artist

## Constitution Check

| Princip | Hvordan planen overholder det |
|---------|-------------------------------|
| I. SystemOne er sandheden | Agentens show er en melding til koordinatoren. Back Office opretter intet show; importen gør, og den lukker meldingen |
| I. Processen må ikke hænge | Meldingen er koordinatorens opgave som i dag (`tasks/derived.js`). Fravalg per år holder fjerne shows ude af runden |
| I. Honorar | Mærkerne og dobbeltbookinger viser aldrig honorar. Matrixen sender stadig kun navn, relation og svar |
| II. Én kilde | Mærkernes regel og tekster står kun i `changeTags.js`. Periodernes regel står kun i `periods.js`. Dobbeltbookingen er ét SQL-fragment i `selectStaffing` |
| II. Genbrug | Manglende show, svar-matrixens fra/til, "Sendes ikke ud" og `members` genbruges. Ingen ny tabel |
| III. Sikkerhed | Nye parametre valideres i `openapi.yaml`. Agentens ret til at melde tjekkes på backend mod artistens agent. `q` er stadig en parameter |
| IV. Små filer | Rækken i bemandingen i egen komponent; `ShowImportPage.jsx` (197 linjer) får periodefilteret i en egen komponent |
| VI. Test | Mærkernes regel (ren enhedstest), agentens melding (rettigheder), dobbeltbooking og søgning på freelancer, `GET /shows` med fra/til |

Ingen overtrædelser.

## Project Structure

```text
backend/
├── openapi.yaml                          (/shows from/to, /missing-shows artistId, tags, alsoOn)
├── src/shows/changeTags.js               (ny: mærkernes regel og tekster)
├── src/shows/shows.service.js            (tags i stedet for badges; from/to)
├── src/repositories/shows.js             (from/to)
├── src/shows/missingShows.service.js, missingShows.route.js
├── src/repositories/missingShows.js      (artistId-filter)
├── src/repositories/staffing.js          (alsoOn per freelancer)
├── src/repositories/staffingOverview.js  (q finder freelancere)
├── src/staffing/overview.service.js, staffing.service.js, answers.service.js (tags, alsoOn)
├── src/mail/showLine.js                  (mærkernes tekster)
└── test/changeTags.test.js, test/clarificationMeeting.test.js (nye)
frontend/src/
├── periods.js (ny), components/PeriodSelect.jsx (ny)
├── components/StaffingShow.jsx, StaffingRow.jsx (ny), AnswersTable.jsx, ShowMembers.jsx
├── components/ShowTable.jsx (Badges læser tags), TourplanTable.jsx, FreelancerShow.jsx, MissingShows.jsx
├── components/ImportChanges.jsx, pages/ShowImportPage.jsx
└── pages/StaffingPage.jsx, StaffingAnswersPage.jsx, ShowsPage.jsx, ArtistPage.jsx, CheckupPage.jsx, PrintPage.jsx
```

**Structure Decision**: Samme tre lag og mapper som 001–005.
