---

description: "Tasks for 005-agentsektioner-og-print"
---

# Tasks: Afsendelse per agent, print af tourplan og overtag tjek-up

**Input**: Design documents from `specs/005-agentsektioner-og-print/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/README.md, quickstart.md

**Tests**: Constitution VI: afsendelse per sektion og godkendelse af trin 4, overtagelse (ansvarlig, mail, rettigheder, næste afsendelse).

**Organization**: To spor: A backend, B frontend. B bygger på kontrakten i `contracts/README.md`.

## Format: `[ID] [P?] [Story] Description`

## Regler for hver opgave

Som 003 og 004: læs constitution og den kode, der ændres; små commits med de to co-author-linjer og ingen andre; aldrig push; ca. 200 linjer per fil; kun "hvorfor"-kommentarer; request-skemaer kun i `backend/openapi.yaml`; SQL kun i `backend/src/repositories/`; hændelser i samme transaktion; ingen nye dependencies.

---

## Phase 1: Spor A - Backend

- [X] T001 [US3] Migration `backend/migrations/021_checkup_takeover.sql` efter data-model.md.
- [X] T002 [US1] `READY`-fragment, `readyArtists` og `sendReady(client, roundId, artistIds)` i `backend/src/repositories/showChanges.js`; `sendReady` nulstiller `checkup_by`.
- [X] T003 [US1] `send(actorUserId, { agentId })` i `backend/src/shows/checkups.service.js`: tjekker trin 4, sender sektionen, godkender trinnet, når intet er klar. `approveSend` deles i tjek og godkendelse i `rounds.service.js`. Body i `openapi.yaml`.
- [X] T004 [US1] `ready` per artist i rundens visning (`conditions.js`).
- [X] T005 [US3] `takeOver` i `showChanges.js` og `checkups.service.js`, `POST /agent-checkups/{artistId}/take-over` bag `requireCoordinator` (generel fejltekst). Kontrakt i `openapi.yaml`.
- [X] T006 [US3] `openCheckups` og `rounds.artists` læser den, der overtog; `derived.checkups` og `agent.setAgent` bruger den.
- [X] T007 [US1] [US3] Test `backend/test/agentSections.test.js`. Kør de berørte tests.

## Phase 2: Spor B - Frontend

- [X] T010 [US1] `SendStep.jsx` med én `AgentSection.jsx` per agent: artister med antal og status, knap per sektion, "Sendt" når intet er klar.
- [X] T011 [US2] `PrintPage.jsx` på `/print/:artistId` uden menu: tourplan som PDF'en med honorar, mærker, fremhævede felter, tomme rækker og sidefod. `@page` i sidens egen `<style>`, så kun printet er på tværs; logo i `public/logo-bank.png`.
- [X] T012 [US2] "Print" ved artisterne i trin 4 og på tjek-up-siden.
- [X] T013 [US3] `TakeOver.jsx`: "Overtag" ved sendte artister i trin 4 og 5 for ansvarlig koordinator og administratorer; åbner tjek-up'en. Runden viser, hvem der overtog.

## Phase 3: Polish

- [X] T020 `make test`, `make lint` og frontend-build grønne. Quickstart punkt 2 og 3 gennemgås manuelt i browseren.
