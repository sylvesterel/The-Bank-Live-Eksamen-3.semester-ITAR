---

description: "Tasks for 006-rettelser-efter-afklaring"
---

# Tasks: Rettelser efter afklaringsmøde

**Input**: Design documents from `specs/006-rettelser-efter-afklaring/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/README.md, quickstart.md

**Tests**: Constitution VI: mærkernes regel (ren enhedstest), agentens ret til at melde (autorisation), dobbeltbooking og søgning på freelancer, `GET /shows` med fra/til.

**Organization**: Én fase per user story. Backend-opgaver køres én ad gangen (fælles testdatabase); frontend-opgaver i forskellige filer kan køres parallelt efter kontrakten i `contracts/README.md`.

## Format: `[ID] [P?] [Story] Description`

## Regler for hver opgave

Som 003–005: læs constitution og den kode, der ændres, og alle kaldere; små commits med de to co-author-linjer og ingen andre; aldrig push; ca. 200 linjer per fil; kun "hvorfor"-kommentarer; request- og svarskemaer kun i `backend/openapi.yaml`; SQL kun i `backend/src/repositories/`; ingen nye dependencies; design-tokens fra Tailwind-temaet.

---

## Phase 1: Setup

Ingen. Ingen migration og ingen nye dependencies (data-model.md).

## Phase 2: Foundational

- [X] T001 `frontend/src/periods.js`: `periodOptions(today)` giver år fra året før i år til tre år frem, hver som "ÅÅÅÅ" (1.1.–31.12.), "Sommer ÅÅÅÅ" (1.5.–30.9.) og "Vinter ÅÅÅÅ/ÅÅ" (1.10.–30.4. året efter), med `{ label, from, to }` som ISO-datoer; `inRange(date, from, to)` til lister i browseren. `frontend/src/components/PeriodSelect.jsx`: et `Field`-select "Periode", der viser den valgte periode ud fra `fra`/`til` og kalder `onChange({ from, to })` ("Alle" rydder begge). Research §2.

---

## Phase 3: User Story 1 - Bemandingens shows som rækker, der kan foldes ud (P1) 🎯 MVP

**Goal**: Hvert show på en artists bemanding er en sammenfoldet række med dato, status og antal svar.

**Independent Test**: Spec US1.

- [X] T010 [P] [US1] `frontend/src/components/StaffingRow.jsx` (ny): den sammenfoldede række som `<details>`/`<summary>` (native, tastatur og skærmlæser gratis): ugedag og dato, tid, venue og by, `StaffingState` og antal Kan, Kan ikke og mangler svar (Afventer svar + Ledig (intet svar)) talt fra `show.members` med `state` som i `AnswersTable` (kun aktive). Indholdet er `StaffingShow`'s nuværende krop.
- [X] T011 [US1] `frontend/src/components/StaffingShow.jsx`: kortet bliver rækkens indhold, så fejl, kvittering og handlinger står i det udfoldede show. `frontend/src/pages/StaffingPage.jsx`: "Fold alle ud"/"Fold alle sammen" for de viste; et link med `#show-id` åbner netop det show (`open`); bidder og faner som i dag. `PeriodSelect` filtrerer de viste shows på `fra`/`til` i URL'en (T001).

---

## Phase 4: User Story 2 - Filtrér på år og sæson og fravælg shows (P1)

**Goal**: Periodefilter på fire lister og ét flueben for alle viste i importen.

**Independent Test**: Spec US2.

- [X] T020 [US2] Backend: `GET /shows` får valgfri `from` og `to` (format date) i `backend/openapi.yaml`; `backend/src/shows/shows.service.js` indsnævrer `period(name)` med dem (senest af `from`'erne, tidligst af `to`'erne); `backend/src/repositories/shows.js` `list` får `to` som `s.start_date <= to`. Test i `backend/test/clarificationMeeting.test.js`: tre shows i 2027 og 2028, `from=2027-05-01&to=2027-09-30` giver kun sommerens.
- [X] T021 [P] [US2] `frontend/src/pages/ShowsPage.jsx`: `PeriodSelect` sætter `fra`/`til`, som sendes som `from`/`to` (som svar-matrixens `usePaged`-parametre). `frontend/src/pages/StaffingAnswersPage.jsx`: `PeriodSelect` ved siden af "Fra" og "Til", som den udfylder.
- [X] T022 [P] [US2] Importens forhåndsvisning: `PeriodSelect` filtrerer de viste rækker i `frontend/src/components/ImportChanges.jsx` og `frontend/src/pages/ShowImportPage.jsx` (mulige match og ændringer). Et flueben "Med i runden" over listen sætter eller fjerner alle viste rækkers nøgler i `excluded` på én gang; slået fra, når filtret ikke rammer noget. Filteret i egen komponent, så `ShowImportPage.jsx` ikke vokser over ca. 200 linjer.

---

## Phase 5: User Story 3 - Mærker (P1)

**Goal**: "Ny dato", "Ændret dag", "Bekræftet tid" og "Ændret tid" overalt, hvor ændringsmærker vises.

**Independent Test**: Spec US3.

- [X] T030 [US3] `backend/src/shows/changeTags.js` (ny) efter research §3: `changeTags(changes)` tager `null` (nyt show) eller `[{ kind?, field, from, to }]` og giver `[{ key, label }]` i rækkefølgen new, day, timeConfirmed, time, changed, missing, returned, uden dubletter. Klokkeslæt er `/\b([01]?\d|2[0-3])[:.][0-5]\d\b/`. Ren enhedstest `backend/test/changeTags.test.js`: nyt show, startdato, "TBA" → "20:00", "" → "20:00", "19:00" → "20:00", venue, slutdato alene er "Ændret", mangler og tilbage, og to mærker på én gang.
- [X] T031 [US3] `backend/src/shows/shows.service.js` `toShow`: `tags` af de ventende ændringer (`kind`, `field`, `oldValue`, `newValue`) i stedet for `badges`. Freelancerens shows (`backend/src/staffing/answers.service.js` og `staffing.service.js`, hvor `changeLines` bruges): `tags: changeTags(changes)`. `backend/src/mail/showLine.js`: mærket er `changeTags(show.changes)[0].label` i stedet for "Ny"/"Ændret", med mailens to stilarter efter `key === 'new'`. `Tag`-skema og `tags` på showskemaerne i `backend/openapi.yaml`, `badges` fjernes. Ret `badges` i `backend/test/showApproval.test.js` og `backend/test/agentCorrections.test.js`, og kør de berørte tests.
- [X] T032 [P] [US3] Frontend: `Badges` i `frontend/src/components/ShowTable.jsx` viser `show.tags` (`label` fra API'et, stil efter `key`: new mint, missing stiplet, de andre med kant) plus "Aflyst"; `ImportChanges.jsx` bygger sine mærker som `{ key, label: changeKinds[key].badge }`. `TourplanTable.jsx`: rækkens mærker er `show.tags` undtagen den, hvis `key` er gruppens slags. `frontend/src/pages/PrintPage.jsx`: mærket er `show.tags[0]`. `frontend/src/components/FreelancerShow.jsx`: "Nyt show" og "Ændret – svar igen" viser mærkerne fra `show.tags` (fx "Ny dato", "Ændret dag").

---

## Phase 6: User Story 4 - Agenten melder et nyt show (P2)

**Goal**: Agenten melder et manglende show, som står i artistens tourplan.

**Independent Test**: Spec US4.

- [X] T040 [US4] Backend: `POST /missing-shows` bag `requireInternal`; `backend/src/shows/missingShows.service.js` `report` giver adgang til ansvarlig koordinator, administratorer og artistens aktive agent, ellers 403 "Kun artistens agent, den ansvarlige koordinator og administratorer kan melde et manglende show" (artisten findes ikke stadig 400). `GET /missing-shows?artistId=` i `openapi.yaml` og `backend/src/repositories/missingShows.js` `listOpen`. Test i `clarificationMeeting.test.js`: agenten melder for sin artist (201), en anden medarbejder får 403, agenten kan ikke melde for en anden artist (403), og `artistId` filtrerer.
- [X] T041 [P] [US4] `frontend/src/components/MissingShows.jsx` får `artist` (valgfri): med en artist hentes `?artistId=`, artistvalget skjules, overskriften er "Ikke i SystemOne endnu", og formularen står for agenten (`me.id === artist.agent?.id`) og for dem, der kan i dag; noten foreslår "fx tid og setup". Står på `frontend/src/pages/ArtistPage.jsx` og under tourplanen i `frontend/src/pages/CheckupPage.jsx`. "Ret i SystemOne" er uændret.

---

## Phase 7: User Story 5 - Find en freelancer på tværs af artister (P2)

**Goal**: Matrixens søgning finder freelancere, og dobbeltbookinger markeres.

**Independent Test**: Spec US5.

- [X] T050 [US5] Backend: `backend/src/repositories/staffingOverview.js` `shows`: `q` matcher også en aktiv freelancer på showet (`u.name ILIKE`), ud over `showSearch`. `backend/src/repositories/staffing.js` `selectStaffing`: hver freelancer får `alsoOn` (distinkte artistnavne) efter data-model.md "Dobbeltbooket" (intet gældende nej til nogen af de to shows); et svar tæller kun, hvis det gælder (`ASKED`/`ANSWERED` fra `staffingRules.js`). `backend/src/staffing/overview.service.js` sender `alsoOn` med. `alsoOn` i `openapi.yaml`. Test i `clarificationMeeting.test.js`: søgning på en freelancers navn finder deres shows hos to artister; to shows samme dag giver `alsoOn` med den anden artist; et "Kan ikke" til det ene fjerner markeringen.
- [X] T051 [P] [US5] Frontend: `frontend/src/components/AnswersTable.jsx` får søgningen og fremhæver de freelancere, hvis navn indeholder den (også dem med "Kan"); søgefeltets pladsholder nævner freelancer i `StaffingAnswersPage.jsx`. Et stille mærke "Dobbeltbooket" med `alsoOn` i `title` står ved freelanceren i matrixen og i `frontend/src/components/ShowMembers.jsx` (bemandingen og showsiden).

---

## Phase 8: Polish

- [X] T060 `make test`, `make lint` og frontend-build grønne. Quickstart punkt 1–5 gennemgås i browseren. (402/402 tests. Punkt 1, 2, 4 og 5 klikket igennem; punkt 3 set i importens forhåndsvisning og i mailen, fordi dev-databasen ikke blev importeret i.)
- [X] T061 Spec-status "Implemented" og opgaverne krydset af.

---

## Dependencies & Execution Order

- T001 før T011, T021 og T022.
- Backend én ad gangen i rækkefølgen T020 → T030 → T031 → T040 → T050 (fælles testdatabase og `openapi.yaml`).
- Frontend efter kontrakten: T010/T011 (US1), T021/T022 (US2), T032 (US3, efter T031), T041 (US4, efter T040), T051 (US5, efter T050). Opgaverne rører forskellige filer, undtagen `StaffingAnswersPage.jsx` (T021 og T051), som tages efter hinanden.
- User stories er uafhængige; kun US1 og US2 deler `PeriodSelect`.

## Parallel Example

```text
Agent A (backend): T020 → T030 → T031 → T040 → T050
Agent B (frontend): T001 → T010 → T011 → T021 → T022
Agent C (frontend): T032 (når T031 er inde) → T041 → T051
```

## Implementation Strategy

MVP er US1 (kun frontend). Derefter US2 og US3 (P1), så US4 og US5 (P2). Hver story kan afprøves for sig med quickstart.

---

## Phase 9: Convergence

- [ ] T062 Del `backend/src/repositories/staffing.js` (240 linjer) efter ansvar, fx overdragelse og godkendelse for sig og afsendelse, "Set" og opgaver for sig, eller begrund størrelsen i planen; ret alle importer og kør de berørte tests per Constitution IV (contradicts)
