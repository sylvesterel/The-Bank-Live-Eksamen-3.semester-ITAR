---

description: "Tasks for 004-overblik-og-historik"
---

# Tasks: Overblik, spring runden over, historik og meget data

**Input**: Design documents from `specs/004-overblik-og-historik/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/README.md, quickstart.md

**Tests**: Constitution VI: spring over og flytning (kerne-logik i runden), sider og søgning (validering), svar-filteret og permission-rækker.

**Organization**: Fire spor, der kan køre parallelt, fordi de rører forskellige filer: A backend runde, B backend lister, C frontend lister, D frontend runde og overblik. `backend/openapi.yaml` deles af A og B; hver redigerer kun sine egne stier og skemaer.

## Format: `[ID] [P?] [Story] Description`

## Regler for hver opgave

Som 003: læs constitution og den kode, der ændres; små commits med de to co-author-linjer og ingen andre; aldrig push; ca. 200 linjer per fil; kun "hvorfor"-kommentarer; request-skemaer kun i `backend/openapi.yaml`; SQL kun i `backend/src/repositories/`; hændelser i samme transaktion; ingen nye dependencies.

---

## Phase 1: Setup (fælles)

- [X] T001 `frontend/src/usePaged.js`, `frontend/src/components/Pager.jsx` og `frontend/src/components/SearchField.jsx`: filtre og side i URL'en, ét sted.
- [X] T002 `backend/src/repositories/paging.js`: `count(*) OVER ()` → `{ items, total }` og `likePattern(q)` med escapede `%` og `_`.

## Phase 2: Spor A - Backend runde (US2, US3)

- [X] T010 [US2] Migration `backend/migrations/017_round_skip_history.sql` efter data-model.md.
- [X] T011 [US2] `closeRound(client, round, outcome, actorUserId, now, note)` i `backend/src/rounds/rounds.service.js`: gemmer øjebliksbilledet (`rounds.artists` + `showIds` + agentrettelser) og lukker. Alle lukninger (`skip`, trin 7, `up_to_date`, `unresolved`) går gennem den.
- [X] T012 [US2] `roundCarryOver.unfinished(client, active)` erstatter `unfinishedBefore`: åbne sendte runder fra tidligere uger og `skipped` uden `carried_at`. `carryOver` sætter `carried_at`. `skip` tager `{ reason }`, virker på ethvert trin, nulstiller ikke-tjekkede ændringer og kalder `carryOver`. `POST /rounds/{id}/skip` i `openapi.yaml`.
- [X] T013 [US3] `view` bruger øjebliksbilledet for en lukket runde, der har et (tidsstempler læses tilbage som `Date`). `GET /rounds/{id}` får `note` og `history` fra ny `backend/src/rounds/history.js` (tidslinje, tal, shows med aktuelle svar via bemandingens query og `member()`). `GET /rounds` med sider og `note`. Kontrakt i `openapi.yaml`.
- [X] T014 [US2] [US3] Test `backend/test/roundSkip.test.js`: spring over før og efter afsendelse, nulstilling, flytning nu og ved næste runde, artister i produktion bliver, begrundelse > 500 afvises, historikken uændret efter flytningen. Kør de berørte round-tests.

## Phase 3: Spor B - Backend lister (US1, US5)

- [X] T020 [US5] Migration `backend/migrations/018_list_indexes.sql` (tjek eksisterende indekser først).
- [X] T021 [US5] `GET /shows` med `period`, `q`, sider. `GET /freelancers` med `q`, `status`, sider, og ny `GET /freelancers/{id}`. `GET /freelancers/{id}/shows` med `period` og sider. `GET /artists?q=`. Kontrakt i `openapi.yaml`.
- [X] T022 [US1] `GET /staffing/shows` (svar-matrix) med `mine`, `artistId`, `answers`, `from`, `to`, `q` og sider, bygget på `selectStaffing` og `toShow`. `GET /staffing` henter kun det, tallene kræver.
- [X] T023 [US1] [US5] Test `backend/test/lists.test.js` (sider og total, søgning med `%`, perioder, svar-filteret, `mine`) og rækker i `permissions.test.js`. Ret eksisterende tests, der bruger de gamle svar-former.

## Phase 4: Spor C - Frontend lister (US5)

- [X] T030 [US5] `ShowsPage.jsx`: periode-faner, søgning, sider. `FreelancersPage.jsx`: søgning, status, sider.
- [X] T031 [US5] `FreelancerPage.jsx` og `FreelancerEditPage.jsx` henter `GET /freelancers/{id}`; freelancerens shows med periode og sider.
- [X] T032 [US5] `ArtistsPage.jsx`: søgning. Freelancer-vælgerne i `AddShowFreelancer.jsx` og `SetupMembers.jsx` søger på serveren (aktive, højst 20 forslag). Alle andre brugere af `/api/freelancers`, `/api/shows` og `/api/artists` tilpasses.
- [X] T033 [US5] `StaffingPage.jsx`: shows i bidder af 20 med "Vis flere"; "Godkend alle" og modtagerne regner stadig på alle hentede shows.

## Phase 5: Spor D - Frontend runde og overblik (US1–US4)

- [X] T040 [US2] "Spring over" i `RoundPage.jsx` på ethvert trin for enhver åben runde, med valgfri begrundelse og en tekst om, hvad der sker (før/efter afsendelse).
- [X] T041 [US3] `RoundHistoryPage.jsx` med sider og begrundelse. `RoundRecord.jsx` med tidslinje, tal for ugen, artister med shows og bemandingssvar (nye komponenter under `components/round/`).
- [X] T042 [US1] Ny `StaffingAnswersPage.jsx` (`/bemanding/svar`): svar-matrix med filtre i URL'en og sider; et show fører til bemandingen eller showsiden. Faner mellem "Artister" og "Shows og svar" på begge bemandingssider.
- [X] T043 [US4] Tal for mine artister øverst i Bemanding og som blok på `OverviewPage.jsx`, med links til det filtrerede (fra `GET /staffing`).

## Phase 6: Polish

- [X] T050 Gennemgang med agenter (backend og frontend) mod spec og constitution; fund rettes ved rodårsagen.
- [X] T052 [US1] Gennemgang og tjek-up henter kun shows med åbne ændringer (`GET /shows?pending=true`), så mange års shows aldrig skubber en ventende ændring ud af siden.
- [X] T053 Analysens backend-fund (K1 stille runde, M2 afvist agentrettelse, L3 flyttet artist i tidslinjen, `q` med `+`, id over bigint, ingen kontaktdata i matrixen) med regressionstests i `roundSkip.test.js` og `lists.test.js`.
- [X] T054 Analysens frontend-fund (forældede svar i `useList`, link til et sendt show, side forbi slutningen, enheden i tallene, kompakt matrix, fokus i "Spring over", stille historik, én artistliste i en lukket runde og de små fund).
- [X] T055 Mails i HTML med The Bank Lives design: ét layout, tekst og HTML i samme mail, al dynamisk tekst escapes.
- [X] T051 `make test`, `make lint` og frontend-build grønne. Quickstart gennemgået.
