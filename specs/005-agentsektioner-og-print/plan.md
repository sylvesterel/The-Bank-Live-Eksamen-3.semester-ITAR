# Implementation Plan: Afsendelse per agent, print af tourplan og overtag tjek-up

**Branch**: `main` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-agentsektioner-og-print/spec.md`

## Summary

Tre tilføjelser til runden fra 002:

- **Send per agent** (FR-001–FR-004): `POST /agent-checkups/send` får `{ agentId }` (id eller `null` for "uden agent"). Hvilke artister der er klar, står ét sted (`READY` i `showChanges`), og afsendelsen godkender trin 4, når ingen er klar længere (research §1). Trin 4 i frontend viser én sektion per agent.
- **Print** (FR-005): Ny side `/print/:artistId` uden menu, som henter artistens kommende shows fra det eksisterende `GET /shows` og printes med browserens print (research §2).
- **Overtag tjek-up** (FR-006–FR-008): `show_change.checkup_by` på de sendte, ikke-godkendte ændringer. `openCheckups` og `rounds.artists` læser den, så opgaver og runde får den nye ansvarlige uden ny logik (research §3). Ny `POST /agent-checkups/{artistId}/take-over` bag `requireCoordinator`.

## Technical Context

**Language/Version**: Node.js 26 (ES modules), React 19 + Vite

**Primary Dependencies**: Express 5, express-openapi-validator, pg (alle eksisterende). Ingen nye.

**Storage**: PostgreSQL 18, migration `021_checkup_takeover.sql`

**Testing**: `node:test` mod rigtig PostgreSQL (`make test`)

**Scale/Scope**: 5–20 agenter, 40–200 artister, op til 200 kommende shows per artist i printet

## Constitution Check

| Princip | Hvordan planen overholder det |
|---------|-------------------------------|
| I. Mennesket bevares | Koordinatoren sender stadig selv, nu per agent. Printet giver agenten papir, og koordinatoren indtaster rettelserne |
| I. Korrekthed | Printet læser showene fra samme API som tjek-up'en, så papiret og systemet viser de samme værdier |
| I. Processen må ikke hænge | En tjek-up hos en agent på papir kan overtages, så den har en ansvarlig, der arbejder på den (FR-007) |
| II. Én kilde | "Klar til agenten" er ét SQL-fragment, som både afsendelse og sektionsvalg bruger. Den ansvarlige for en tjek-up afgøres ét sted (`openCheckups`) |
| III. Sikkerhed | Body valideres i `openapi.yaml`. Overtagelse er bag `requireCoordinator` på backend. Honorar vises kun for interne |
| IV. Små filer | Sektionerne i egen komponent; printet i egen side. Ingen fil over ca. 200 linjer |
| VI. Test | Send per sektion og godkendelse af trin 4, overtagelse (ansvarlig, mail, rettigheder, næste afsendelse) |

Ingen overtrædelser.

## Project Structure

```text
backend/
├── migrations/021_checkup_takeover.sql
├── openapi.yaml
├── src/http/authorize.js                (requireCoordinator: generel fejltekst)
├── src/repositories/showChanges.js      (READY, readyArtists, sendReady per artister, takeOver, openCheckups)
├── src/repositories/rounds.js           (checkupBy per artist)
├── src/rounds/rounds.service.js, conditions.js
├── src/shows/checkups.service.js, checkups.route.js
├── src/artists/agent.service.js, src/tasks/derived.js
└── test/agentSections.test.js (ny)
frontend/src/
├── components/round/SendStep.jsx, AgentSection.jsx (ny), TakeOver.jsx (ny), CheckupsStep.jsx, ArtistRow.jsx
├── pages/PrintPage.jsx (ny), CheckupPage.jsx
├── main.jsx, index.css
└── public/logo-bank.png
```

**Structure Decision**: Samme tre lag og mapper som 001–004.
