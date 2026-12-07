---

description: "Tasks for 003-bemanding"
---

# Tasks: Bemanding (produktionsansvarlig og freelancernes svar)

**Input**: Design documents from `specs/003-bemanding/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/README.md, quickstart.md

**Tests**: Constitution VI kræver tests af autorisation, synlighed og validering. Én integrationstest dækker flowet mod rigtig PostgreSQL og Mailpit, og `memberState` testes som ren funktion. `permissions.test.js` får de nye rækker.

**Organization**: Opgaverne er grupperet efter user story (US1–US5 i spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Kan køre parallelt (forskellige filer, ingen afhængighed af ufærdige opgaver)
- **[Story]**: US1–US5 fra spec.md

## Regler for hver opgave

Som 002 (tasks.md, "Regler for hver opgave"): læs constitution og den kode, der ændres; små commits med de to co-author-linjer og ingen andre; aldrig push; ca. 200 linjer per fil; kun "hvorfor"-kommentarer; request-skemaer kun i `backend/openapi.yaml`; frister kun i `backend/src/config/tasks.js`; SQL kun i `backend/src/repositories/`; hændelser i samme transaktion; mails efter commit; ingen nye dependencies.

---

## Phase 1: Setup

- [X] T001 Migration `backend/migrations/011_staffing.sql` efter data-model.md: `artist.production_user_id`, `show.production_at` og `staffing_approved_at/by`, `show_freelancer.requested_at`, tabellen `show_answer` og hændelserne 29–33.
- [X] T002 [P] `ANSWER_WORKDAYS = 3`, `STAFFING_WORKDAYS = 2` og `DECLINES_WORKDAYS = 1` i `backend/src/config/tasks.js`.
- [X] T003 [P] `sendMail` i `backend/src/mail/sendMail.js` sender `cc` og `replyTo` videre.

## Phase 2: Foundational

- [X] T004 `backend/src/staffing/memberState.js`: ren funktion `memberState({ requestedAt, productionAt, answer, answeredAt }, now)` → `{ state, dueAt }` efter data-model.md. Test i `backend/test/staffing.test.js`.
- [X] T005 `copyFromSetup` i `backend/src/repositories/showFreelancers.js` sletter kun rækker, der ikke er i setuppet med samme relation, og indsætter de manglende, så `requested_at` bevares (research §7). Kør `showFreelancers.test.js`.
- [X] T006 [P] `requireFreelancer` i `backend/src/http/authorize.js`.

## Phase 3: User Story 1 - Produktionsansvarlig og overdragelse (P1)

- [X] T007 [US1] `artists.setProduction` og `production` i `findDetail` i `backend/src/repositories/artists.js`. `PUT /api/artists/:id/production` i `backend/src/artists/production.route.js` og `production.service.js` (aktiv medarbejder, hændelse). Kontrakt i `openapi.yaml`.
- [X] T008 [US1] `staffing.release(client, roundId, artistIds)` i `backend/src/repositories/staffing.js`. Kald den fra én hjælper i `backend/src/rounds/rounds.service.js`, som både `releaseArtist` og godkendelsen af trin 5 bruger.
- [X] T009 [US1] Opgaven `staffing` i `backend/src/tasks/derived.js` og `tasks.service.js` (ansvarlig: produktionsansvarlig, ellers koordinatoren som "Vælg produktionsansvarlig"). `Task` i `openapi.yaml`.
- [X] T010 [P] [US1] Frontend: "Produktionsansvarlig" på `ArtistEditPage.jsx` og i artistens meta på `ArtistPage.jsx` med link til bemanding. Opgavetypen i `TasksPage.jsx`.

## Phase 4: User Story 2 - Godkendelse (P1)

- [X] T011 [US2] `staffing.shows(client, artistId, today)`, `staffing.approve(...)` og `staffing.unseenDeclines(...)` i `backend/src/repositories/staffing.js`. `GET /api/artists/:id/staffing` og `POST .../staffing/approve` i `backend/src/staffing/staffing.route.js` og `staffing.service.js`. Kontrakt i `openapi.yaml`.
- [X] T012 [US2] `frontend/src/pages/StaffingPage.jsx` (`/bemanding/:artistId`) og `frontend/src/components/StaffingShow.jsx`: shows med freelancere og tilstand, "Godkend" per show og "Godkend alle", tilføj og fjern med 002's `AddShowFreelancer` og link til setuppet på artistsiden. Svarets tilstand vises ét sted, `frontend/src/components/AnswerState.jsx`.

## Phase 5: User Story 3 - Send mail (P2)

- [X] T013 [US3] `staffing.request(client, artistId, today)` (én `UPDATE ... RETURNING`), `backend/src/mail/staffingRequestMail.js` og `POST .../staffing/send` (grupperet per freelancer, mail efter commit, hændelse, 409 uden nogen at spørge).
- [X] T014 [US3] "Send mail" med personlig tekst på `StaffingPage.jsx`.

## Phase 6: User Story 4 - Freelancerens svar (P2)

- [X] T015 [US4] `answers.myShows(client, freelancerId, today)`, `answers.answerable(...)` og `answers.saveAnswers(...)` i `backend/src/repositories/answers.js`. `GET /api/my/shows` og `POST /api/my/answers` i `backend/src/staffing/answers.route.js` og `answers.service.js`. `/api/my` i `requireAuth`-listen. Kontrakt i `openapi.yaml`.
- [X] T016 [US4] `MyShowsPage.jsx`: liste i datoorden, filter på artist i URL'en, valg af flere shows, "Kan" og "Kan ikke" med begrundelse. Login fører tilbage til den side, der krævede det (`RequireUser.jsx`, `LoginPage.jsx`).

## Phase 7: User Story 5 - Afvisninger (P3)

- [X] T017 [US5] `backend/src/mail/declinesMail.js`: én mail per artist i et svar til den produktionsansvarlige (ellers `settings.responsibleEmails`) med freelanceren som `cc` og `replyTo`.
- [X] T018 [US5] Opgaven `declines` i `derived.js`, `staffing.markSeen(...)` og `POST .../staffing/declines/seen`. "Set" på `StaffingPage.jsx`.
- [X] T019 [P] [US5] `GET /api/freelancers/:id/shows` med `answer`, også for shows freelanceren er fjernet fra. Svar og afvisninger på `FreelancerPage.jsx`.

## Phase 8: Polish

- [X] T020 Integrationstest `backend/test/staffing.test.js` for hele flowet (overdragelse, godkendelse, én mail per freelancer per artist, synlighed uden honorar, massesvar, begrundelse, afvisningsmail per artist, opgaver og "Set") og nye rækker i `backend/test/permissions.test.js`.
- [X] T021 README og `openapi.yaml`-beskrivelsen nævner 003. Kør `make lint` og `make test`.

## Phase 9: Rettelser fra analyse (spec.md, Session 2026-12-06 (2))

- [X] T022 [C1] Migration `backend/migrations/012_show_removals.sql` (data-model.md "show_removal"). `remove` og `copyFromSetup` i `backend/src/repositories/showFreelancers.js` gemmer fjernelsen af en spurgt freelancer i samme statement som sletningen; `add` sletter en fjernelse, der ikke er sendt.
- [X] T023 [C1] Fjernelser i `staffing.shows`, `staffing.openStaffing` og showets status. `staffing.notifyRemovals` og "Send mail" med nye shows og fjernelser i én mail (`staffingRequestMail.js`). Kontrakt i `openapi.yaml`.
- [X] T024 [C1] Fjernelser, der venter, på `StaffingShow.jsx`, og i antallet på "Send mail".
- [X] T025 [H1] `answeredAt` i `POST .../declines/seen` (`staffing.markSeen`, `openapi.yaml`, `StaffingPage.jsx`).
- [X] T026 [P] [H2] Flyt setuppets freelancere og masseopdateringen fra `ArtistPage.jsx` til `frontend/src/components/SetupMembers.jsx` og `OutOfSync.jsx`, og brug dem på `StaffingPage.jsx`.
- [X] T027 [P] [M1] `AddShowFreelancer.jsx` henter freelancere i den åbne formular.
- [X] T028 [M2] Tests i `backend/test/staffing.test.js`: spurgt igen efter en ny overdragelse, én afvisningsmail per artist på tværs af artister, fjernelse i næste mail, og "Set" med et forældet tidspunkt.

## Phase 10: Trin 7, artister én ad gangen og "Ikke løst" (Session 2026-12-06 (3))

- [X] T029 [US6] Migration `013_round_production.sql` (data-model.md "Udvidelse: trin 7").
- [X] T030 [US6] `STEPS`, `stateOf`, betingelser og frister for trin 7 i `conditions.js`; kolonner, `artists`, `toProduction` og `clearReleased` i `repositories/rounds.js`.
- [X] T031 [US6] `toProduction` i `rounds.service.js` (én artist og trin 7), og overdragelsen flyttes fra `release`. "Send til agenter" sender artister, der sendes igen, videre igen. Kontrakt i `openapi.yaml`.
- [X] T032 [US7] `rounds.carryOver` og lukning som `unresolved` ved opslag og import.
- [X] T033 [US6] Frontend: trin 7 på `RoundPage.jsx` (`ProductionStep.jsx`), handlinger per artist i trin 5–7, tilstande i `ArtistState.jsx`, "Ikke løst" i historik.
- [X] T034 [P] [US6] Overblik viser klar til at sende videre, klar til produktion og om alle agenter er færdige.
- [X] T035 [P] [US2] Show-kortets felter og brødkrummen tilbage til bemanding (FR-024).
- [X] T036 [US2] "Skift" (FR-025): `PUT /shows/{id}/freelancers/{freelancerId}`, og formularen fra "Tilføj freelancer" genbrugt på showet og i bemandingen.
- [X] T038 [US5] En afvisning fra en freelancer på showet holder opgaven "Bemanding" åben ("Find afløser"), indtil freelanceren er skiftet eller fjernet (FR-015). En freelancer, der har afvist, får ingen fjernelse.
- [X] T039 [US2] Showsiden viser bemandingen: hvem der er spurgt, hvem der har sagt ja og nej, fjernede afvisninger, og hvem der godkendte freelancerne (FR-026).
- [X] T037 Tests: trin 7 per artist og samlet, bekræftelse ved åbne agentrettelser, "Ikke løst" med flyt til den nye runde, skift af freelancer. Ret eksisterende rundetests til syv trin.

## Phase 11: Skift, "Kan" for freelanceren og svar-link (Session 2026-12-06 (4))

- [X] T040 Udviklingsserveren genstarter, når `openapi.yaml` ændres (`--watch-path`), så en ny rute ikke afvises som ukendt.
- [X] T041 [US2] Migration `014_answer_on_behalf.sql`, `answers.acceptFor` og `POST /shows/{id}/freelancers/{freelancerId}/accept`. "Skift" registrerer den nye som "Kan" (FR-025, FR-027).
- [X] T042 [P] [US2] "Kan" og "Registreret af" på bemandingssiden og showsiden (`MemberAnswer` i `AnswerState.jsx`).
- [X] T043 [US4] Migration `015_answer_links.sql`, `answerLinks.service.js` og -route, link i mailen, fælles `register` med freelancerens egne svar, rate limit og 410 (FR-028).
- [X] T044 [US4] `/svar/:token` (`AnswerLinkPage.jsx`) og `FreelancerFrame.jsx` delt med "Mine shows".
- [X] T045 Tests: "Kan" for en freelancer, skift som "Kan", svar-linket (kun mailens shows, ét svar, 410 bagefter) og rækker i `permissions.test.js`.

## Phase 12: Ét link per freelancer, 7 dage og filter (Session 2026-12-06 (5))

- [X] T046 [US4] Migration `016_answer_link_replaced.sql`; et nyt link erstatter freelancerens ubrugte og samler alt ubesvaret på tværs af artister (`answers.pendingShowIds`). `ANSWER_LINK_DAYS = 7`.
- [X] T047 [US4] Svar-siden grupperer per artist; et brugt, udløbet eller erstattet link beder om login med freelancer-fanen valgt.
- [X] T048 [P] Freelancer-login: to formularer med hver sin `key`, så kodefeltet starter tomt.
- [X] T049 [P] [US2] Faner "Nye", "Sendt" og "Alle" på bemandingssiden (FR-029).
- [X] T050 Test: et nyt link erstatter det gamle og samler to artister.

## Phase 13: Opdatér til setuppet fra bemandingen (Session 2026-12-06 (6))

- [X] T051 [US2] `FREELANCERS_DIFF` i `showFreelancers.js`, brugt af både showsiden og `staffing.shows` (FR-030). Kontrakt i `openapi.yaml`.
- [X] T052 [US2] `FreelancersDiff.jsx` (fra showsiden) med "Overrule" for manuelt ændrede shows på show-kortet; masseopdateringen (`OutOfSync`) over listen, og artistens tal hentes igen efter hver opdatering.
- [X] T053 Test: forskel og manuel ændring på bemandingens shows, og opdatering af et manuelt ændret show.

## Dependencies

- Phase 1–2 før alt andet. US1 før US2 (shows skal være i produktionen). US2 før US3. US3 før US4 (freelanceren ser kun spurgte shows). US4 før US5.
- [P]-opgaver i samme fase rører forskellige filer.
