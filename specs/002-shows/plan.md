# Implementation Plan: Shows (import, overblik og godkendelsesrunder)

**Branch**: `002-shows` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-shows/spec.md`

## Summary

Shows kommer ind fra SystemOnes udtræk (.xlsx eller .csv) gennem samme importmønster som artistimporten: forhåndsvisning med token, "OK" og én transaktion under en advisory lock.

- **Dublettjek**: Showene har intet id, så en ren funktion, `matchShows`, parrer rækker og eksisterende shows på setup, startdato, venue og by. Den arbejder i trin med gensidig entydighed, så resultatet ikke afhænger af rækkefølgen. Usikre par bliver mulige match, som koordinatoren afgør.
- **Ændringer**: Hver forskel gemmes som en `show_change` med tidsstempler for koordinatorens godkendelse, afsendelse til agent og agentens godkendelse.
- **Rettelser**: De gemmes som `correction` og følger BPMN TO-BE (constitution v2.3.0):
  - Koordinatorens rettelser opdaterer showet ved "Rettet i SystemOne" + OK, uden ny import.
  - Agentens rettelser opdaterer showet straks og går parallelt til koordinatoren, så produktionen ikke venter.
- **Opgaver og runde**: Ugens runde (`review_round`, se "Udvidelse 2026-12-05 (2)") gemmer trinenes godkendelser. Tjek-up og "Ret i SystemOne" beregnes ud fra data. Runden åbner mandag kl. 07 ved første opslag eller ved import (ingen scheduler).
- **Artist og indstillinger**: Artister får en agent, og administratorer vælger den ansvarlige koordinator.
- **Afgrænsning**: Ingen nye dependencies, ingen scheduler og intet sendes til band eller crew.

## Udvidelse 2026-12-05 (2): Ugens runde og oprydning i UI

Mandagsopgaven erstattes af `review_round` (migration `004_rounds.sql`). Den har seks trin, hvert med hvem og hvornår, og `CHECK`-regler håndhæver rækkefølgen. Trinenes betingelser beregnes i én fil, `backend/src/rounds/conditions.js`, ud fra ændringer og rettelser med `round_id`. Det retter fejlene fra BPMN-tjekket:
- trinrækkefølgen "godkend → ret" (nu "ret → godkend" som i BPMN)
- lukning ved første afsendelse
- "Ajourført" blokeret af gamle agenttrin
- frist overskredet fra start
- en afvist agentrettelse, der ikke nåede tilbage til agenten

Agentrettelser sender en intern mail til koordinatoren.

Frontend omstruktureres uden nye dependencies:
- `/runde` med `RoundPipeline` og det aktive trins arbejdsflade
- gennemgang per artist med en artistliste og én artists tourplan
- `CorrectionPanel` (native `<dialog>`, ét felt ad gangen)
- kompakt `ShowTable` med månedsgrupper og en overskriftsrække, der bliver stående
- grupperet showside
- Opgaver som én liste med faner
- Overblik med runden

Se research.md §12–§14 og data-model.md "Udvidelse: Ugens runde".

Nye filer:
- **Backend**:
  - `migrations/004_rounds.sql`
  - `rounds/{conditions.js, rounds.service.js, rounds.route.js}`
  - `repositories/rounds.js`
  - `mail/agentCorrectionsMail.js`
  - `test/rounds.test.js`
- **Frontend**:
  - `components/{RoundPipeline, ArtistReview, CorrectionPanel, CorrectionForm, Breadcrumbs, Notice}.jsx` og `components/round/` (én komponent per trin)
  - `pages/{RoundPage, FreelancerEditPage, ArtistEditPage}.jsx`

Disse fjernes:
- `tasks/mondayTask.js`
- `repositories/mondayTasks.js`
- `test/mondayTask.test.js`
- `pages/ReviewPage.jsx` (erstattes af trin 2–3 i `RoundPage`)

`TasksPage`, `ShowsPage`, `ShowPage`, `ShowImportPage`, `CheckupPage`, `CorrectionsPage`, `OverviewPage` og `PageHead` omskrives.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js 26 LTS (uændret)

**Primary Dependencies**: Uændret fra 001. Backend bruger Express 5, pg, express-openapi-validator, nodemailer og read-excel-file. Frontend bruger React 19, react-router 8 og Tailwind 4. **Ingen nye.**

**Storage**: PostgreSQL 18. Ny migration `003_shows.sql` ([data-model.md](data-model.md)).

**Testing**: `node:test` mod rigtig PostgreSQL og Mailpit (som 001) plus én ren enhedstest af `matchShows`.

**Target Platform**: Linux-containere (Docker Compose), moderne evergreen-browser

**Project Type**: Webapplikation (frontend, backend, database)

**Performance Goals**:
- Forhåndsvisning af 500 rækker tager under 5 s (SC-001).
- Showlisten med 1000 shows indlæses og filtreres på under 1 s (SC-006).
- Matching er O(rækker × kandidater per artist), hvilket er ubetydeligt ved ca. 1000 shows og 40 artister.

**Constraints**:
- Back Office skriver aldrig til SystemOne.
- Honorar gemmes som `numeric`, aldrig float.
- Kun interne mails.
- Filer er ≤ 2 MB og ≤ 5000 rækker (eksisterende `limits.js`).
- Frister regnes i Europe/Copenhagen.

**Scale/Scope**: Ca. 1000 kommende shows, 40 artister, 500 freelancere og 11 interne (ClickUp T15)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princip | Hvordan planen overholder det | Status |
|---------|-------------------------------|--------|
| I. SystemOne er sandheden (v2.3.0) | Showdata kommer fra import. Back Office' kopi ændres kun ved en bekræftet koordinatorrettelse eller en agentrettelse i tjek-up (BPMN). Alle rettelser ender i "Ret i SystemOne". Back Office skriver aldrig til SystemOne og ændrer aldrig synlighed. | ✅ |
| I. Ét udskifteligt importmodul | Showimportens grænse er `shows/import/readShowRows.js`. Fil-læsningen deles med artistimporten via `backend/src/import/`. Et API kan erstatte `readShowRows` uden ændringer i matching, plan og godkendelse. | ✅ |
| I. Mennesket bevares | Intet sendes til artister, band eller crew. Kun interne tjek-up-mails sendes, efter at koordinatoren har trykket "Send til agenter". | ✅ |
| I. Korrekthed (v2.3.0) | Matching er deterministisk og testet. Showværdier ændres kun af import, af agentens rettelse eller af en rettelse bekræftet udført i SystemOne. En import overskriver ikke en åben agentrettelse med den gamle værdi. | ✅ |
| I. Honorar | Alle interne ser honorar (afklaret 2026-12-05). Freelancere får 403. Reglen om honorar i udsendte tourplaner hører til udsendelsesfeaturen. | ✅ |
| I. Processen må ikke hænge | Alle opgaver har en ansvarlig og en frist (beregnet). Rettelser kan afvises. Afsendelse sker per artist, så én artist ikke blokerer resten. Kollegaer kan løse andres opgaver. | ✅ |
| II. Genbrug og én kilde | Importen genbruger `readTable`, `limits`, `importBody`, `tokenFor` og låsen. Kolonner, labels og parsere for showfelter ligger kun i `shows/fields.js`. Frister ligger kun i `config/tasks.js`. Tourplanformatet ligger kun i `TourplanTable.jsx`, og formatering kun i `format.js`. | ✅ |
| III. Sikkerhed | Uploads valideres på indhold, størrelse og kolonner. Alle bodies og query-parametre er skemavalideret i `openapi.yaml`. Queries er parametriserede. Rettigheder tjekkes i backend (`requireInternal`, `requireAdmin` på indstillinger). Fejl er generiske. Ingen nye persondata. Mail-linket kræver login. | ✅ |
| IV. Små filer og lag | routes → services → repositories. `matchShows` er ren logik uden I/O. Én fil per ansvar (se strukturen). | ✅ |
| V. Dokumentation | Ingen nye docs ud over spec-mappen. Kommentarer kun om *hvorfor*, fx matchingens trin og fristernes begrænsning. | ✅ |
| VI. Pragmatisk test | Test af import (matching og plan), godkendelse, rettelser og rettigheder. Ingen UI-tests. | ✅ |
| Tech stack og rammer | Ingen nye dependencies. Migration 003. Tokens bruges fra `@theme`, og `alert` bruges kun til overskredne frister og fejl. | ✅ |

**Post-design re-check (efter Phase 1)**:
- Datamodellen er i 3NF. Trin, status og opgaver beregnes.
- `presence` og `review_round`s trin og udfald er de eneste tilstande, og begge er beslutninger, der ikke kan udledes.
- Kontrakten dækker FR-001 til FR-037.
- To ting tilføjes Complexity Tracking. Ingen brud.

## Project Structure

### Documentation (this feature)

```text
specs/002-shows/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/README.md   # endpoints og skemaer → backend/openapi.yaml ved implementering
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

Kun nye (+), flyttede (→) og ændrede (~) filer:

```text
backend/
├── openapi.yaml                       ~ nye stier og skemaer (contracts/README.md)
├── migrations/003_shows.sql           + show_field, show, show_import, show_change, correction,
│                                        artist.agent_user_id, app_setting, hændelsestyper
├── migrations/004_rounds.sql          + review_round, round_id på show_change og correction, notified_at
├── src/
│   ├── app.js                         ~ requireAuth-stier, importBody på /api/show-imports, nye routere
│   ├── config/tasks.js                + mandag 07, tirsdag 16, 1/2 arbejdsdage, tidszone, addWorkdays
│   ├── import/                        → flyttet fra artists/import (generisk)
│   │   ├── readTable.js               ~ Date → YYYY-MM-DD før tekst
│   │   ├── limits.js
│   │   ├── importBody.js              (fra import.route.js)
│   │   └── table.js                   + kolonneopslag, rækkeløkke, {row,message}, byKeys, sorted, tokenFor
│   ├── artists/
│   │   ├── import/                    ~ bruger ../../import/*
│   │   ├── artists.service.js         ~ agent i detalje
│   │   └── agent.route.js / agent.service.js   + PUT /artists/:id/agent
│   ├── shows/
│   │   ├── fields.js                  + feltregister: kolonne, filkolonne, label, parse, format
│   │   ├── import/
│   │   │   ├── readShowRows.js        + fil → gyldige rækker + fejl (udskiftelig grænse)
│   │   │   ├── matchShows.js          + ren matching (FR-007–FR-010)
│   │   │   ├── planShowImport.js      + rækker + DB → forhåndsvisning + token
│   │   │   ├── applyShowImport.js     + lås, genberegn, valg, skriv shows og ændringer
│   │   │   ├── applyCorrections.js    + samspil med åbne rettelser ved import (holder applyShowImport < 200 linjer)
│   │   │   └── showImport.route.js    + preview / apply
│   │   ├── shows.route.js / shows.service.js       + liste, detalje, freelancerens shows
│   │   ├── changes.route.js / changes.service.js   + godkend (koordinator, agent)
│   │   ├── corrections.route.js / corrections.service.js + opret, liste, udført, afvis
│   │   └── checkups.route.js / checkups.service.js + send til agenter (+ mail efter commit)
│   ├── tasks/
│   │   ├── tasks.route.js             + GET /tasks
│   │   ├── tasks.service.js           + samler opgaver, ansvarlig og frister
│   │   ├── derived.js                 + beregnede opgaver: corrections, checkup
│   ├── rounds/                        + conditions.js (trinbetingelser), rounds.service.js, rounds.route.js
│   ├── settings/settings.route.js / settings.service.js  + GET/PUT /settings
│   ├── repositories/                  + shows.js, showChanges.js, corrections.js, settings.js, rounds.js
│   │                                  ~ artists.js (agent, lås → imports.js), imports.js (+ lock)
│   └── mail/agentCheckupMail.js       + {subject,text}
└── test/
    ├── helpers.js                     ~ resetDb-liste, createShow, setAgent, setCoordinator
    ├── matchShows.test.js             + ren: spec-eksempler (dato flyttet, Vega marts/nov, 10/3–10/4, Heden/Trekanten)
    ├── showImport.test.js             + preview/apply, idempotent, mulige match, mangler/tilbage, 409, fixture
    ├── showApproval.test.js           + koordinator → send → agent, ny import nulstiller, aflyst, mail, opgaver
    ├── corrections.test.js            + opret, udført opdaterer show, import lukker, afvis, efterfølgende ændring
    ├── permissions.test.js            ~ nye rækker; import-sti
    └── fixtures/shows.csv, shows.xlsx + syntetisk udtræk (ikke kundens testdata)

frontend/src/
├── main.jsx                           ~ nye routes
├── components/Layout.jsx              ~ Shows, Opgaver, Indstillinger (admin)
├── components/TourplanTable.jsx       + tourplanformat (FR-017), ændrede felter, inline-rettelse, godkend
├── format.js                          + ugedag, dato/interval, honorar ("–" for 0)
└── pages/
    ├── ShowsPage.jsx, ShowPage.jsx, ShowImportPage.jsx           +
    ├── FreelancerPage.jsx                                         + (FreelancersPage linker hertil)
    ├── TasksPage.jsx, RoundPage.jsx, CorrectionsPage.jsx, CheckupPage.jsx  +
    ├── FreelancerEditPage.jsx, ArtistEditPage.jsx                 +
    ├── SettingsPage.jsx                                           +
    └── ArtistPage.jsx                                             ~ vælg agent
```

**Structure Decision**: Strukturen fra 001 fortsætter med domænemapper (`shows/`, `tasks/` og `settings/`), routes og services per mappe og al SQL i `repositories/`. Den generiske import flyttes til `backend/src/import/`, så artist- og showimporten deler fillæsning, token og lås.

### Sikkerheds- og korrekthedsdetaljer til implementeringen

- **Kandidater til matching**: Hentes med én query per import, alle shows for filens artister med `start_date >= current_date` eller en startdato fra filen. Brug ikke én query per række.
- **Valg af mulige match**: Valideres mod den genberegnede plan. Et `showId`, der ikke er kandidat, giver 400, ikke 404. Det må ikke afsløre, om showet findes.
- **Lås**: Import, "rettelse udført" og "send til agenter" tager `imports.lock`. Godkendelser bruger rækkelåse (`FOR UPDATE`) på de berørte `show_change`.
- **Afsendelse**: "Send til agenter" sætter `sent_to_agent_at`, `round_id` og trin 4 i én transaktion. Mails sendes bagefter, én per artist, og fejl logges uden at blive vist som 500.
- **Rettelse oprettet**: Værdien parses med feltets parser og gemmes i normaliseret form. Ugyldig værdi giver 400 med feltets label. `checkup: true` er kun tilladt for shows i en åben tjek-up (ellers 409). Så sættes showet straks under importlåsen. En erstattet rettelse bevarer `systemone_value`.
- **Ansvarlig**: En opgave står aldrig uden ansvarlig. Uden valgt koordinator er det rollen "Administratorer".
- **Runden**: `ensureRound` kaldes i `GET /tasks`, `GET /rounds/current` og i importen, så en import om mandagen aldrig efterlader en hængende runde.
- **Rettigheder**: Freelancere afvises af `requireInternal` på alle nye routere. `PUT /settings` kræver også `requireAdmin`. Agentvalg og koordinatorvalg tjekker i service-laget, at brugeren er en aktiv medarbejder.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Feltnøglerne står både i `show_field` (migration) og i `shows/fields.js` | Databasen håndhæver, at `show_change.field_key` og `correction.field_key` kun er kendte felter (sidste forsvar, som `security_event_type` i 001). Koden skal kende kolonne, filkolonne, label og parser per felt. | Kun en `CHECK` med en liste gentager listen på samme måde. Kun koden lader ugyldige nøgler komme ind via fejl eller manuelle indgreb. Listen ændres kun sammen med en migration. |
| `backend/openapi.yaml` (ca. 1300 linjer) og tre testfiler lidt over 200 linjer (`showImport`, `corrections`, `permissions`) | `openapi.yaml` er den eneste kilde til validering og Swagger (001, research 2). Testfilerne er tabeldrevne eller scenarieorienterede. | At dele kontrakten ville kræve et bundle-trin og bryde "én kilde". At dele testene ville sprede ét scenarie over flere filer. |
| `show_change.old_value` og `new_value` som tekst ved siden af showets typede kolonner | `old_value` er den senest *godkendte* værdi, som ikke længere står nogen steder, når showet er opdateret. Den kan derfor ikke udledes. `new_value` er tekst, så én kolonne kan dække alle felttyper. | At gemme hele showversioner (historiktabel) er tungere og dublerer alle kolonner. At udlede `old_value` er umuligt efter opdateringen. |
