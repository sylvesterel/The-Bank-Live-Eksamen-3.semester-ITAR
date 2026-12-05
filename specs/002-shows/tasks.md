---

description: "Tasks for 002-shows"
---

# Tasks: Shows (import, overblik og godkendelsesrunder)

**Input**: Design documents from `specs/002-shows/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/README.md, quickstart.md

**Tests**: Constitution VI kræver tests af import og datarens, autorisation og validering. Derfor er der testopgaver for hver historie med kerne-logik.
- Testene skrives før implementeringen og skal fejle først.
- De kører mod en rigtig PostgreSQL (`backoffice_test`) og Mailpit, uden mocks.
- `matchShows` testes som ren funktion.

**Organization**: Opgaverne er grupperet efter user story (US1–US6 i spec.md), så hver historie kan bygges og testes for sig.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Kan køre parallelt (forskellige filer, ingen afhængighed af ufærdige opgaver)
- **[Story]**: US1–US6 fra spec.md

## Regler for hver opgave

- **Læs først**:
  - constitution (`.specify/memory/constitution.md`, v2.3.0)
  - spec.md (især Clarifications)
  - plan.md ("Sikkerheds- og korrekthedsdetaljer")
  - research.md og data-model.md
  - den kode, der ændres. Gennemgå alle kaldere af en funktion, før den ændres.
- **Commit**:
  - Én commit per logisk skridt, mindst én per opgave.
  - Beskeden slutter med præcis disse to linjer og ingen andre (ingen AI-co-author):
    `Co-authored-by: nola0002 <nola0002@stud.ek.dk>`
    `Co-authored-by: johannejeils-ek <joje0006@stud.ek.dk>`
- **Push**: aldrig.
- **Filstørrelse**: ca. 200 linjer per fil.
- **Kommentarer**: kun "hvorfor", aldrig "hvad".
- **Én kilde**:
  - Request-skemaer ligger kun i `backend/openapi.yaml`.
  - Showfelter (kolonne, filkolonne, label, parser, visning) ligger kun i `backend/src/shows/fields.js`.
  - Frister og tidszone ligger kun i `backend/src/config/tasks.js`.
  - Importgrænser ligger kun i `backend/src/import/limits.js`.
  - Designtokens ligger kun i `frontend/src/index.css` (`@theme`).
  - Formatering af dato og honorar ligger kun i `frontend/src/format.js`.
- **SQL**: kun parametriseret og kun i `backend/src/repositories/`. Undtagelser er migrationer og test-hjælpere.
- **Lag**: routes klarer kun HTTP, services klarer forretningslogik og transaktioner, og repositories klarer SQL. `matchShows` har ingen I/O.
- **Nye stier**: tilføjes `requireAuth`-listen i `backend/src/app.js` før validatoren, og beskrives i `backend/openapi.yaml` efter `contracts/README.md`, med `additionalProperties: false` og `'4xx': $ref Error`.
- **Fejlsvar**: altid `{ "error": { "code", "message" } }` med en dansk besked og ingen interne detaljer.
- **Hændelser (FR-037)**: registreres med `securityEvents.record(client, key, { actorUserId })` i samme transaktion.
- **Ingen nye dependencies.**
- **Kundens testfil** (`The_Bank_Live_tourplan_TESTDATA.xlsx`) committes aldrig. Repoet har kun syntetiske fixtures.

---

## Phase 1: Setup (fælles importmodul)

**Purpose**: Generalisér den eksisterende artistimport, så showimporten kan genbruge den (research.md §1–§2).

- [X] T001 Flyt de generiske dele af `backend/src/artists/import/` til `backend/src/import/` uden at ændre adfærd:
  - `readTable.js` og `limits.js` (uændrede).
  - `importBody.js`: `importBody` fra `import.route.js`.
  - `table.js`: kolonneopslag fra `parseRows.js` (`columnIndexes(header, columns)`, der matcher uden hensyn til store og små bogstaver og giver `HttpError(400, 'Filen mangler kolonnen X')`), samt `byKeys`, `sorted` og `tokenFor` fra `planImport.js`.

  Advisory-låsen flyttes fra `repositories/artists.js` (`lockImports`) til `backend/src/repositories/imports.js` som `lock(client)` med én fast nøgle (`hashtext('import')`).

  Opdatér alle kaldere: `artists/import/*.js` og `backend/src/app.js:8`. `backend/test/permissions.test.js:3` importerer `previewImport` fra `artists/import/planImport.js`, som bliver liggende. Tjek den, men den skal normalt ikke ændres. Kør `artistImport.test.js` og `permissions.test.js`. De skal være grønne uden ændringer i testene.
- [X] T002 Udvid `readTable` i `backend/src/import/readTable.js`, så en `Date`-celle fra `read-excel-file` bliver til `YYYY-MM-DD` (UTC-komponenter) før `String(...)`. Andre celler er uændrede. Artistimporten påvirkes ikke, fordi den ikke har datoer.
- [X] T003 [P] Opret syntetiske fixtures i `backend/test/fixtures/` uden rigtige persondata. Brug kolonnerne fra FR-001 og artisterne "Testartist - Band", "Testartist - Duo" og "Anden Artist - Band":
  - `shows.csv` (UTF-8, `;`, BOM), ca. 12 rækker, alle med datoer i 2030. Skal indeholde:
    - to shows for samme setup samme dag på forskellige venues
    - et flerdagsshow
    - Tidspunkt "TBC" og "09.00 - 18.00"
    - Honorar "42.500", "0" og tom celle
    - Slut Dato tom
    - en tom sidste række
  - `shows.xlsx` med samme indhold, hvor Start Dato og Slut Dato er rigtige datoceller i én række og Excel-serienumre uden datoformat i en anden. Generér den med `write-excel-file` i en midlertidig container (`docker run --rm node:26-alpine …`). Den må ikke blive en dependency, og kun filen committes.
  - `shows-invalid.csv` med: manglende Artist, Artist uden " - ", "ugyldig" som Start Dato, Slut Dato før Start Dato, Honorar "abc" Artist "testartist - band" (afviger kun i store og små bogstaver fra et SystemOne-navn) og "TESTARTIST - Trio" (nyt setup, men artistnavnet afviger kun i store og små bogstaver).

**Checkpoint**: Artistimporten virker uændret, og showimporten har sine byggesten.

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: Ingen historie kan begynde, før denne fase er færdig.

- [X] T004 Opret `backend/migrations/003_shows.sql` præcis efter data-model.md:
  - `show_field(key text PK)` med de 15 nøgler: `setup`, `venue`, `city`, `start_date`, `end_date`, `time_text`, `set_length`, `setup_text`, `notes`, `stage`, `systemone_status`, `fee`, `breakeven`, `currency`, `visibility`.
  - `show`:
    - `setup_id` NOT NULL FK RESTRICT
    - tekstlængder: venue ≤ 300, city ≤ 200, time_text, set_length og setup_text ≤ 200, notes og stage ≤ 2000, systemone_status ≤ 100, currency ≤ 10, visibility ≤ 50
    - `end_date >= start_date`
    - `fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (fee >= 0)` og `breakeven numeric(12,2) NULL CHECK (breakeven >= 0)`
    - `presence NOT NULL DEFAULT 'present' CHECK (presence IN ('present','missing','cancelled'))`
    - indeks `(setup_id, start_date)` og `(start_date)`
  - `show_import`.
  - `show_change`:
    - `kind CHECK (kind IN ('new','changed','missing','returned'))`
    - `CHECK ((kind = 'changed') = (field_key IS NOT NULL))`
    - `sent_to_agent_at` kræver `coordinator_approved_at`, og `agent_approved_at` kræver `sent_to_agent_at`
    - `UNIQUE NULLS NOT DISTINCT (show_id, kind, field_key) WHERE agent_approved_at IS NULL`
  - `correction`:
    - `applied_at`
    - `resolution CHECK (resolution IN ('done','import','rejected'))`
    - `CHECK ((resolution = 'rejected') = (reject_reason IS NOT NULL))`, reject_reason 1–500 tegn
    - `UNIQUE (show_id, field_key) WHERE resolution IS NULL`
  - `artist.agent_user_id` NULL FK `employee(user_id)` ON DELETE SET NULL.
  - `app_setting`: `id boolean PK DEFAULT true CHECK (id)`, `responsible_coordinator_user_id` NULL FK `employee(user_id)` SET NULL. Indsæt rækken.
  - `monday_task`:
    - `week_start date PK`
    - `outcome CHECK (outcome IN ('sent','skipped','up_to_date'))` med `closed_by` og `closed_at`
    - `CREATE UNIQUE INDEX ON monday_task ((true)) WHERE outcome IS NULL`
  - Brugerreferencer er `ON DELETE SET NULL`.
  - `security_event_type` id 12–18: `shows_imported`, `show_changes_approved`, `correction_created`, `correction_resolved`, `agents_notified`, `artist_agent_changed`, `settings_changed`.
- [X] T005 [P] Opret `backend/src/config/tasks.js` med konstanterne:
  - `TIME_ZONE = 'Europe/Copenhagen'`
  - mandagsopgave kl. 07, frist tirsdag kl. 16
  - `REVIEW_WORKDAYS = 1`, `CORRECTIONS_WORKDAYS = 1`, `CHECKUP_WORKDAYS = 2`
  - `addWorkdays(date, n)` (kun mandag til fredag) med en `// ponytail:`-kommentar om, at danske helligdage ikke tælles (research.md §8).
- [X] T006 Opret `backend/src/shows/fields.js` (efter T004, fordi længdegrænserne skal stemme med migrationen), feltregistret og den eneste kilde til showfelter. Hvert felt har `key` (= `show_field.key`), `column` (kolonne på `show`), `header` (kolonnenavn i filen), `label` (dansk), `parse(text) → { value } | { error }` og `display(value) → string`. Parsere:
  - **Dato**: `YYYY-MM-DD`, `D.M.YYYY` (også `-` og `/`) og Excel-serienumre (heltal 20000–80000, dag 0 = 1899-12-30).
  - **Beløb**: tusindtalspunktum fjernes, og komma bliver punktum. Regex `^\d{1,10}(\.\d{1,2})?$`. Resultatet er en tekst som "42500.00", aldrig float. Tom honorar = "0.00", tom breakeven = null.
  - **Tekst**: trim, tom → null, og længdegrænserne fra T004.
  - **`setup`**: SystemOne-navnet uændret (trim).

  Eksportér også listen af feltnøgler til `openapi.yaml`'s enum `ShowFieldKey` (skrives i hånden og holdes ens, se Complexity Tracking i plan.md).
- [X] T007 [P] Udvid `backend/test/helpers.js`:
  - `resetDb()`'s TRUNCATE-liste med `show`, `show_import`, `show_change`, `correction` og `monday_task`. `app_setting` nulstilles med UPDATE.
  - Hjælpere `createShow({ setupId, startDate, venue, city, … })`, `setAgent(artistId, userId)` og `setCoordinator(userId)`, alle via SQL direkte som de eksisterende hjælpere.
- [X] T008 [P] Opret `frontend/src/format.js` med:
  - `weekday(date)` (dansk ugedag, "Flere dage" for et interval)
  - `dateText(start, end)` (`DD.MM.YYYY` eller `DD.MM – DD.MM.YYYY`)
  - `feeText(fee)` ("–" for 0, ellers dansk tusindtalsformat)

  Al visning af dato og honorar bruger kun disse.

**Checkpoint**: Skema, feltregister og hjælpere er på plads.

---

## Phase 3: User Story 1 - Koordinator importerer shows uden dubletter (Priority: P1) 🎯 MVP

**Goal**: Upload → forhåndsvisning med nye, ændrede, manglende, tilbagevendte og mulige match → "OK" i én transaktion. Se FR-001–FR-014 og research.md §4–§6.

**Independent Test**: Quickstart-scenarie 1 og 2 med `backend/test/fixtures/shows.*` og lokalt med kundens testfil.

### Tests for User Story 1

- [X] T009 [P] [US1] Skriv `backend/test/matchShows.test.js`, en ren enhedstest uden database. Den skal dække:
  - samme show uændret (trin 1)
  - flyttet dato → par (3 af 4)
  - to shows samme setup samme dag på forskellige venues (Heden Live/Trekanten) → hvert sit par
  - Vega marts (fortid, ikke i fil) + ny Vega november → intet par, nyt show
  - 10/3 og 10/4 på samme venue, hvor 10/4 flyttes til 12/4 → 10/3 uændret og 12/4 parret med 10/4, med samme resultat når rækkefølgen af rækker og shows vendes om
  - to lige gode rækker til ét show → begge mulige match
  - dato og venue ændret i samme by → muligt match (2 af 4)
  - aflyst show matches igen
  - et show matches aldrig af to rækker
- [X] T010 [P] [US1] Skriv `backend/test/showImport.test.js` (tests først). Den skal dække:
  - Preview af `shows.csv` og `shows.xlsx` giver samme plan, og databasen er uændret.
  - Apply med token opretter shows, setups for ukendte SystemOne-navne og `new`-ændringer. Samme fil igen giver 0 ændringer og `upToDate`.
  - En fil med flyttet dato og ændret tidspunkt giver `changed` med felter og gammel og ny værdi. Ændres feltet igen før godkendelse, er der stadig én ændring med oprindelig `old_value`. Ændres det tilbage, forsvinder ændringen.
  - Et kommende show, der mangler i filen, bliver `presence = 'missing'` med en `missing`-ændring. Shows i fortiden og aflyste shows markeres ikke.
  - Matches et `missing`-show igen før agentgodkendelse, slettes ændringen, og `presence = 'present'`. Matches et aflyst show, giver det `returned` og `presence = 'present'`.
  - Et show med afventende `new` og ændrede felter i næste import får ingen `changed`-rækker (FR-014).
  - Venue- og setup-skift giver `changed` og ingen dubletter (SC-002).
  - Mere end 10 % manglende giver en advarsel i `warnings`.
  - Mulige match kræver `matches`: uden giver 400, et show, der ikke er kandidat, giver 400, og et gyldigt valg virker.
  - `shows-invalid.csv` giver `errors` med rækkenumre og grunde, og apply giver 400.
  - Data ændret mellem preview og apply giver 409.
  - Honorar "42.500" gemmes som `42500.00`.
  - `shows_imported` logges.
  - Freelancer får 403.

### Implementation for User Story 1

- [X] T011 [US1] Opret `backend/src/shows/import/matchShows.js` med `matchShows(rows, shows, today)`, som returnerer `{ pairs, possible, unmatchedRows, unmatchedShows }` præcis efter research.md §4:
  - Kandidater er samme artist med `start_date >= today` eller samme startdato som rækken. Aflyste shows er med.
  - Parametrene er setup (eksakt), startdato (eksakt), venue og by (trim og små bogstaver).
  - Trinene er (1) 4 ens og samme tidspunkt, (2) 4 ens, (3) 3 ens. Et par dannes kun ved gensidig entydighed blandt uparrede.
  - Mulige match er uparrede med ≥ 2 ens parametre.

  En kommentar forklarer *hvorfor* gensidig entydighed (rækkefølgeuafhængighed). Ingen I/O.
- [X] T012 [US1] Opret `backend/src/shows/import/readShowRows.js` med `readShowRows(buffer)`, som returnerer `{ rows, errors }`. Det er den udskiftelige grænse (constitution I).
  - Bruger `readTable` og `columnIndexes` med filkolonnerne fra `fields.js` (alle 15 skal findes).
  - Parser hver række med feltparserne. Ugyldige rækker giver `{ row, message }` efter FR-003 (rækkenummer, hvor overskriften er 1). Tomme rækker ignoreres. Tom Slut Dato = Start Dato.
  - Artist skal kunne deles med `parseSystemoneName` (`backend/src/artists/systemoneName.js`).
- [X] T013 [US1] Opret `backend/src/repositories/shows.js` med:
  - `candidatesForArtists(client, artistNames, dates, today)`: én query, setup og artist joinet.
  - `insert`, `updateFields(client, id, fields)` og `setPresence`.

  Opret `backend/src/repositories/showChanges.js` med:
  - `upsertChanged(client, { showId, importId, field, oldValue, newValue })`. Opdaterer en afventende række (`agent_approved_at IS NULL`) og nulstiller `coordinator_approved_*` og `sent_to_agent_at` (FR-014).
  - `deletePending(client, showId, kind, field)`, `insertKind(client, …)` til new, missing og returned, og `pendingFor(client, showIds)`.

  Udvid `backend/src/repositories/setups.js` med `findBySystemoneNames(client, names)`, der matcher på `lower(systemone_name)` og returnerer det gemte navn, og `backend/src/repositories/artists.js` med `findByNamesInsensitive` (`lower(name)`). Brug eksisterende `insert`.
- [X] T014 [US1] Opret `backend/src/shows/import/planShowImport.js` med `readShowPlan(client, buffer, today)`, som returnerer `{ token, summary, changes, possible, warnings, errors }` efter `ShowImportPreview`:
  - `readShowRows` → kandidater → `matchShows` → diff per felt med `fields.js` (`display` til `from` og `to`).
  - Det, der matcher den afventende ændrings `old_value`, giver ingen ændring.
  - Nye setups, missing og returned beregnes.
  - Advarsel ved > 10 % manglende kommende shows (FR-005).
  - Et SystemOne-navn eller artistnavn, der kun i store og små bogstaver afviger fra et eksisterende, giver en fejlrække (FR-004).
  - Token = `tokenFor` af planen med sorterede lister.

  Funktionen ændrer intet. Eksportér `previewShowImport(buffer)`.
- [X] T015 [US1] Opret `backend/src/shows/import/applyShowImport.js` med `applyShowImport(buffer, token, matches, actorUserId)`. I én transaktion:
  1. `imports.lock`.
  2. `readShowPlan` igen. Fejl giver 400, og et andet token giver 409.
  3. Parse og validér `matches` mod `possible`: præcis dækning, kandidat og intet show to gange. Ellers 400 uden at afsløre, om et show findes.
  4. Opret `show_import`, nye setups og artister (som artistimporten), nye shows med `new`.
  5. Opdatér matchede felter med `upsertChanged`/`deletePending`. Et show med afventende `new` eller `returned` får ingen `changed` (FR-014). Umatchede kommende shows, der ikke er aflyst, bliver `missing`. Et matchet `missing`-show uden agentgodkendelse: slet ændringen og sæt `presence = 'present'`. Et matchet aflyst show: `returned` og `presence = 'present'`.
  6. Log `shows_imported`.

  Returnér `{ summary, upToDate }`. Brug `rethrowConflict` som artistimporten.
- [X] T016 [US1] Opret `backend/src/shows/import/showImport.route.js` med `POST /api/show-imports/preview` og `POST /api/show-imports/apply?token=&matches=`, begge med `requireInternal`.
  - Mount `requireAuth` og `importBody` på `/api/show-imports` før validatoren i `backend/src/app.js`.
  - Beskriv begge i `backend/openapi.yaml` med skemaerne `ShowImportPreview`, `ShowImportSummary` og `ShowFieldKey`. `token` har pattern `^[0-9a-f]{64}$`, og `matches` har pattern `^(\d+:(\d+|new))(,\d+:(\d+|new))*$`.
- [X] T017 [P] [US1] Opret `frontend/src/pages/ShowImportPage.jsx` (`/shows/import`) efter mønstret i `ArtistImportPage.jsx`:
  - Upload viser forhåndsvisningen med tal, sektioner for nye, ændrede (felt: fra → til), manglende og tilbage samt nye setups. `warnings` vises som almindelig tekst, ikke rød.
  - Fejlrækker vises med `ErrorText`.
  - Hvert muligt match har et valg mellem kandidaterne og "Nyt show".
  - "OK" er deaktiveret ved fejl eller uafgjorte valg. Den sender `apply?token=…&matches=…`. Ved 409 vises "Data er ændret – upload igen". Resultatet eller "Ajourført" vises bagefter.

  Tilføj routen i `frontend/src/main.jsx` og menupunktet "Shows" i `frontend/src/components/Layout.jsx`, der foreløbig peger på `/shows/import`.

**Checkpoint**: Shows kan importeres uden dubletter. MVP.

---

## Phase 4: User Story 2 - Shows, showdetaljer og en freelancers shows (Priority: P2)

**Goal**: Lang liste med kun artistfilter, detalje med setup, agent, freelancere, ændringer og rettelser, og en freelancers shows. Se US2 og FR-034.

**Independent Test**: Quickstart-scenarie 3.

- [X] T018 [US2] Udvid `backend/src/repositories/shows.js` med:
  - `list(client, { artistId })`, sorteret efter `start_date` og `time_text`, med artist, setup, badges fra afventende ændringer og `state` beregnet efter data-model.md ("Afledte værdier").
  - `detail(client, id)` med setup, agent (aktiv eller null), medlemmer (`setup_member` + freelancer: navn, mail, telefon, relation), ændringer med trin og rettelser.
  - `listForFreelancer(client, freelancerId)` via `setup_member`.

  Brug `json_agg` som de eksisterende repositories.
- [X] T019 [US2] Opret `backend/src/shows/shows.service.js` og `backend/src/shows/shows.route.js` med `GET /api/shows?artistId=`, `GET /api/shows/{id}` (404 hvis ukendt) og `GET /api/freelancers/{id}/shows`, alle med `requireInternal`.
  - `artistId` konverteres i handleren, fordi Express 5 ikke konverterer query-typer.
  - Beskriv dem i `backend/openapi.yaml` (`ShowListItem`, `ShowDetail`, `Correction`), og tilføj stierne til `requireAuth` i `app.js`.
- [X] T020 [P] [US2] Opret `frontend/src/pages/ShowsPage.jsx` (`/shows`):
  - Én lang tabel med DAG, DATO, TID, VENUE, BY, ARTIST, SETUP og STATUS samt badges (Ny, Ændret, Mangler, Tilbage, Aflyst).
  - Kun ét filter, et artistvalg fra `/api/artists`.
  - Knappen "Importér udtræk" går til `/shows/import`.

  Opret `frontend/src/pages/ShowPage.jsx` (`/shows/:id`) med alle felter inkl. honorar via `format.js`, setup og setup-tekst, agent, freelancere med relation og mail, afventende ændringer (fra → til) og rettelser.

  Registrér `/shows` og `/shows/:id` i `frontend/src/main.jsx`, og peg menupunktet "Shows" på `/shows`.
- [X] T021 [US2] Opret `frontend/src/pages/FreelancerPage.jsx` (efter T020, fordi begge ændrer `main.jsx`) (`/freelancere/:id`) med navn, kontakt, setups og shows fra `/api/freelancers/{id}/shows`. Lad navnene i `frontend/src/pages/FreelancersPage.jsx` linke hertil, og tilføj routen i `main.jsx`.

**Checkpoint**: Overblikket over shows virker.

---

## Phase 5: User Story 3 - Koordinator godkender ændringer i opgavefanen (Priority: P3)

**Goal**: Tourplanoverblik per artist, godkend show, artist eller alle, og opgaven "Godkend ændringer". Se FR-013–FR-017 og FR-028–FR-029.

**Independent Test**: Quickstart-scenarie 4.

- [X] T022 [P] [US3] Skriv `backend/test/showApproval.test.js` (koordinatordelen, tests først). Den skal dække:
  - Godkend ét show, én artist og alle med `stage: 'coordinator'`. `coordinator_approved_by` og `_at` sættes, og `show_changes_approved` logges.
  - At godkende noget, der ikke afventer koordinatoren, ændrer intet.
  - En ny import, der ændrer et godkendt felt igen, giver "afventer koordinator" igen.
  - `GET /api/tasks` viser én `review`-opgave med frist (ældste import + 1 arbejdsdag), så længe der er afventende ændringer, og ingen, når alt er godkendt. Testen kører **uden** valgt koordinator, så ingen mandagsopgave skjuler `review`, uanset ugedag. Ansvarlig er `{ kind: 'role', role: 'admin' }` (C2).
- [X] T023 [US3] Udvid `backend/src/repositories/showChanges.js` med `approve(client, { stage, showIds, artistId, actorUserId })`:
  - Låser med `FOR UPDATE`.
  - Trinnet `coordinator` gælder kun rækker uden `coordinator_approved_at`. Trinnet `agent` gælder kun sendte rækker uden `agent_approved_at`.
  - Returnerer de godkendte rækker.

  Opret `backend/src/shows/changes.service.js` og `backend/src/shows/changes.route.js` (`POST /api/show-changes/approve`, `requireInternal`) og log `show_changes_approved`. Agenttrinnet bruges først i US5, men endpointet dækker begge. Skemaet i `openapi.yaml` er `oneOf`, så `artistId` er påkrævet ved `stage: 'agent'` (kun artistens tjek-up).
- [X] T024 [US3] Opret `backend/src/tasks/tasks.service.js` (`listTasks(client, user, now)`: samler opgaver, ansvarlig og frister), `backend/src/tasks/derived.js` (forespørgsler for de beregnede opgaver) og `backend/src/tasks/tasks.route.js` (`GET /api/tasks`, `requireInternal`, kalder `listTasks` med `new Date()`):
  - Beregn opgaven `review` (frist via `config/tasks.js`, `overdue`, `mine`, `counts.changes`).
  - Ansvarlig er `app_setting`-koordinatoren som `{ kind: 'user', id, name }`. Uden koordinator er det `{ kind: 'role', role: 'admin', name: 'Administratorer' }`, aldrig null (constitution I). `mine` er sand for brugeren selv eller for en administrator ved rolle-ansvar.
  - Opret `backend/src/repositories/settings.js` med `get(client)` (kun læsning her).

  Beskriv `Task` i `openapi.yaml` efter `contracts/README.md`.
- [X] T025 [P] [US3] Opret `frontend/src/components/TourplanTable.jsx`, tourplanformatet fra FR-017:
  - Kolonner: DAG, DATO, TID, VENUE, BY, SETUP (setlængde – setup-tekst), NOTER (noter og scene), STATUS og HONORAR (`feeText`).
  - "Ny" er et mint-mærke. Ændrede felter vises fremhævet med den gamle værdi under. Rød bruges ikke, for det er ikke en fejl.
  - Props: `shows`, `onApprove(showIds)` og senere `onCorrect(showId, field, value)`.
- [X] T026 [P] [US3] Opret `frontend/src/pages/TasksPage.jsx` (`/opgaver`). Den viser mine opgaver og alle åbne opgaver med ansvarlig og frist, og overskredne frister i `alert`.

  Opret `frontend/src/pages/ReviewPage.jsx` (`/opgaver/godkend`): `TourplanTable` per artist med shows, der afventer koordinatoren, og knapperne "Godkend show", "Godkend artist" og "Godkend alle".

  Tilføj menupunktet "Opgaver" og routes i `Layout.jsx` og `main.jsx`.

**Checkpoint**: Koordinatoren kan godkende ugens ændringer på skærmen.

---

## Phase 6: User Story 4 - Rettelser bliver til en opgave om at rette SystemOne (Priority: P4)

**Goal**: Rettelser fra overblikket, opgaven "Ret i SystemOne", markér og OK uden ny import, afvis, og samspil med import. Se FR-018–FR-022 og research.md §10.

**Independent Test**: Quickstart-scenarie 5.

- [X] T027 [P] [US4] Skriv `backend/test/corrections.test.js` (tests først). Den skal dække:
  - En koordinatorrettelse lader showet være uændret, logger `correction_created` og giver opgaven `corrections`.
  - En ugyldig værdi (fx dato "abc") giver 400 med feltets label.
  - En ny rettelse af samme felt erstatter den åbne.
  - `POST /corrections/done` sætter showets felt og lukker med `done` uden `show_change`.
  - En import med den rettede værdi giver 0 ændringer. En import med en anden værdi giver én ændring.
  - En import med den rettede værdi, før rettelsen er udført, lukker den med `import`.
  - Afvis kræver en begrundelse og lukker med `rejected`.
  - En åben koordinatorrettelse (`applied_at IS NULL`) blokerer artisten. En åben agentrettelse gør ikke (bruges i US5).
  - En erstattet rettelse bevarer `systemone_value` (den senest importerede værdi).
  - `checkup: true` på et show uden åben tjek-up giver 409.
- [X] T028 [US4] Opret `backend/src/repositories/corrections.js` med:
  - `upsertOpen(client, { showId, field, systemoneValue, correctedValue, createdBy, applied })`. Ved konflikt på den åbne række opdateres kun `corrected_value`, `created_by`, `created_at` og `applied_at`, og `systemone_value` bevares.
  - `listOpen(client)` med show og artist
  - `resolve(client, ids, resolution, actorUserId, reason?)`
  - `openForShows(client, showIds)`
  - `updateSystemoneValue(client, id, value)`
- [X] T029 [US4] Opret `backend/src/shows/corrections.service.js`. Alt ændres under `imports.lock` og logges med `correction_created` eller `correction_resolved`.
  - **create** (`{ field, value, checkup }`):
    - Parser værdien med `fields.js`. `systemone_value` er showets nuværende værdi for en ny rettelse.
    - `checkup: true` er en agentrettelse. Showet skal have sendte, ikke agentgodkendte ændringer, ellers 409. Showets felt og `applied_at` sættes straks.
    - `checkup: false` er en koordinatorrettelse, og showet er uændret. Konteksten afgør typen, ikke showets tilstand (analyse C1).
  - **done**: sætter feltet, hvis `applied_at` er NULL, og lukker med `done`.
  - **reject**: sætter `systemone_value` tilbage, hvis rettelsen var anvendt.
  - **list**.

  Opret `backend/src/shows/corrections.route.js`:
  - `POST /api/shows/{id}/corrections`
  - `GET /api/corrections`
  - `POST /api/corrections/done`
  - `POST /api/corrections/{id}/reject`

  Alle med `requireInternal`. Beskriv dem i `openapi.yaml`.
- [X] T030 [US4] Opret `backend/src/shows/import/applyCorrections.js` og kald den fra `planShowImport.js` og `applyShowImport.js` (holder dem under ca. 200 linjer). Åbne rettelser håndteres efter data-model.md ("Import og åben rettelse på feltet"):
  - Importens værdi = `corrected_value` → luk med `import`, og der kommer ingen ændring.
  - Importens værdi = `systemone_value` og `applied_at` sat → ingen ændring (agentens værdi står).
  - Ellers (tredje værdi) → almindelig ændring. `systemone_value` sættes til importens værdi, og `applied_at` nulstilles, så "Rettet i SystemOne" sætter feltet igen (analyse H4).
- [X] T031 [US4] Udvid `backend/src/tasks/derived.js` og `tasks.service.js` med opgaven `corrections` (ansvarlig som i T024, frist = ældste åbne + 1 arbejdsdag, `counts.corrections`).
- [X] T032 [P] [US4] Udvid `frontend/src/components/TourplanTable.jsx` med inline-rettelse: uncontrolled input, gem ved blur, Enter blurer, tom værdi fortryder, som i `ArtistPage.jsx`. Den kalder `onCorrect`, og en åben rettelse vises ved siden af værdien fra SystemOne.

  Opret `frontend/src/pages/CorrectionsPage.jsx` (`/opgaver/ret`, registreres i `main.jsx`): listen (show, felt, SystemOne-værdi, rettet værdi, hvem), afkrydsning af én eller alle, knappen "Rettet i SystemOne" + "OK" (`/corrections/done`) og "Afvis" med begrundelse.

  Kobl `ReviewPage` til `POST /api/shows/{id}/corrections` med `checkup: false`.

**Checkpoint**: Fejl rettes ét sted og huskes uden ny upload.

---

## Phase 7: User Story 5 - Agenten tjekker sin artists shows (Priority: P5)

**Goal**: Agent per artist, "Send til agenter" per klar artist med mail, agentens tjek-up og agentrettelser parallelt (BPMN). Se FR-023–FR-027.

**Independent Test**: Quickstart-scenarie 6.

- [X] T033 [P] [US5] Udvid `backend/test/showApproval.test.js` med agentdelen (tests først). Den skal dække:
  - `PUT /artists/{id}/agent` virker kun med en aktiv medarbejder og logger `artist_agent_changed`.
  - "Send til agenter":
    - sender kun klare artister (en artist med afventende koordinatorændring eller åben koordinatorrettelse venter, mens en åben agentrettelse ikke blokerer)
    - giver 409 uden ansvarlig koordinator
    - sætter `sent_to_agent_at` og logger `agents_notified`
    - sender én mail per artist til agenten i Mailpit med link `/opgaver/tjek-up/:artistId`
    - lægger en artist uden agent hos koordinatoren med `missingAgent`
  - En ny afsendelse med åben tjek-up tilføjer til den, og fristen beholdes.
  - Agentgodkendelse giver showet `state = 'approved'`, også med en åben agentrettelse.
  - En agentrettelse (`checkup: true`) ændrer showet straks, og en import med den gamle værdi ændrer det ikke. En import med en tredje værdi nulstiller `applied_at`.
  - En koordinatorrettelse på et andet felt af et show i tjek-up ændrer ikke showet (C1).
  - `stage: 'agent'` uden `artistId` giver 400.
  - En godkendt `missing` giver `presence = 'cancelled'` og aldrig "Godkendt".
  - En ny import på et felt, der afventer agenten, sender det tilbage til koordinatoren og fjerner det fra tjek-up'en.
- [X] T034 [US5] Udvid `backend/src/repositories/artists.js` med `setAgent(client, artistId, userId)` og agent (id, navn, aktiv) i detaljen.
  - Opret `backend/src/artists/agent.service.js` og `agent.route.js` (`PUT /api/artists/{id}/agent`). Den validerer en aktiv medarbejder, ellers 400.
  - Udvid `GET /api/artists/{id}` med `agent`.
  - Opret `GET /api/employee-options` (aktive medarbejdere `{id,name}`, `requireInternal`) i `backend/src/users/employees.route.js` med et repository-kald i `backend/src/repositories/employees.js`.
  - Beskriv det hele i `openapi.yaml`.
- [X] T035 [US5] Opret `backend/src/mail/agentCheckupMail.js(artistName, link)`, som returnerer `{subject, text}`.

  Opret `backend/src/shows/checkups.service.js` og `checkups.route.js` (`POST /api/agent-checkups/send`, `requireInternal`). I én transaktion under `imports.lock`:
  - Find klare artister efter FR-024.
  - Sæt `sent_to_agent_at` på deres koordinatorgodkendte, ikke sendte ændringer.
  - Luk en åben mandagsopgave med `sent`. Denne opgave **opretter** `backend/src/repositories/mondayTasks.js` med `closeOpen(client, outcome, actor)`, og T039 udvider den.
  - Log `agents_notified`.

  Efter commit sendes én mail per artist til agenten eller koordinatoren med `sendMail` (link = `FRONTEND_ORIGIN` + `/opgaver/tjek-up/:artistId`). Fejl logges uden at give 500.
- [X] T036 [US5] Udvid `backend/src/shows/changes.service.js`: når agenttrinnet godkender en `missing`-ændring, sættes `presence = 'cancelled'`.

  Udvid `backend/src/tasks/derived.js` og `tasks.service.js` med `checkup`-opgaver per artist (ansvarlig = aktiv agent, ellers som i T024 med `missingAgent`, frist = ældste ikke-agentgodkendte `sent_to_agent_at` + 2 arbejdsdage).
- [X] T037 [P] [US5] Udvid `frontend/src/pages/ArtistPage.jsx` med et agentvalg (`/api/employee-options`, "Ingen agent" tilladt).

  Opret `frontend/src/pages/CheckupPage.jsx` (`/opgaver/tjek-up/:artistId`, registreres i `main.jsx`) med `TourplanTable` for artistens sendte shows, "Godkend show", "Godkend alle" (`stage: 'agent'`, `artistId`) og inline-rettelse med `checkup: true`.

  Tilføj knappen "Send til agenter" på `ReviewPage.jsx`. Den viser resultatet per artist og markerer "mangler agent". Opgavekort for tjek-up på `TasksPage.jsx`.

**Checkpoint**: Hele kvalitetsløkken koordinator → agent → SystemOne virker.

---

## Phase 8: User Story 6 - Mandagsopgave til den ansvarlige koordinator (Priority: P6)

**Goal**: Indstillinger, mandagsopgaven (oprettes ved første opslag) med trin, frist, overspringning og "Ajourført". Se FR-030–FR-033 og research.md §7.

**Independent Test**: Quickstart-scenarie 7.

- [X] T038 [P] [US6] Skriv `backend/test/mondayTask.test.js` (tests først) med et simuleret tidspunkt: kald `ensureMondayTask(client, now)` og `listTasks(client, user, now)` direkte. Den skal dække:
  - Før mandag kl. 07 er der ingen opgave. Efter er der én. Næste mandag med åben opgave er der stadig kun én, med den oprindelige frist og overskredet.
  - Uden koordinator er der ingen opgave.
  - "Spring over" giver `skipped`, og afventende ændringer findes stadig (opgaven `review`).
  - En import med 0 ændringer og intet afventende giver `up_to_date`.
  - "Send til agenter" giver `sent`.
  - `review` vises ikke, mens mandagsopgaven er åben.
  - `PUT /settings` som almindelig medarbejder giver 403. Som administrator logges `settings_changed`. En ikke-aktiv medarbejder giver 400.
- [X] T039 [US6] Opret `backend/src/tasks/mondayTask.js` med `ensureMondayTask(client, now)` (`INSERT … ON CONFLICT DO NOTHING` efter research.md §7), `skip(client, actor)` og `closeUpToDate(client, actor)`.
  - Udvid `backend/src/repositories/mondayTasks.js`.
  - Kald `ensureMondayTask` først i `GET /api/tasks`.
  - Kald `ensureMondayTask(client, new Date())` i `applyShowImport` og i "Send til agenter" (T035) i samme transaktion, før opgaven eventuelt lukkes (analyse M2).
  - Kald `closeUpToDate` i `applyShowImport`, når importen gav 0 ændringer, og intet afventer.
  - Tilføj `POST /api/tasks/monday/skip` (404 uden åben opgave) i `tasks.route.js`.
- [X] T040 [US6] Udvid `backend/src/tasks/tasks.service.js` med opgaven `monday`:
  - ansvarlig fra indstillinger, frist tirsdag kl. 16 i ugen, `overdue`
  - `steps { upload, review, corrections, send }` beregnet ud fra ugens import, afventende ændringer og åbne rettelser
  - `overdueCheckups` (artist og frist) for tjek-ups, hvis frist er overskredet (FR-032)
  - skjul `review`, mens mandagsopgaven er åben.

  Opret `backend/src/settings/settings.service.js` og `settings.route.js` (`GET /api/settings` interne, `PUT /api/settings` `requireAdmin`, kun aktiv medarbejder, ellers 400, log `settings_changed`). Udvid `repositories/settings.js` med `setCoordinator`. Beskriv det i `openapi.yaml`.
- [X] T041 [P] [US6] Opret `frontend/src/pages/SettingsPage.jsx` (`/indstillinger`) med et valg af ansvarlig koordinator fra `/api/employee-options`. Tilføj menupunktet "Indstillinger" med `role: 'admin'` og routen under admin-gruppen i `main.jsx`.

  Udvid `TasksPage.jsx` med mandagsopgaven: trin som afkrydsning, frist, overskredne tjek-ups (i `alert`), links til import, godkend og ret, og "Spring over". Uden koordinator vises en advarsel til administratorer.

**Checkpoint**: Mandagsrutinen fra BPMN TO-BE starter processen.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T042 Udvid `backend/test/permissions.test.js` tabeldrevet med alle nye endpoints fra `contracts/README.md`:
  - Freelancer får 403 på alt.
  - Almindelig medarbejder får 403 på `PUT /settings` og adgang til resten.
  - Anonym får 401 (SC-007).
- [X] T043 Gennemgå `backend/openapi.yaml` mod `contracts/README.md`, så alle stier, skemaer og patterns er med, og Swagger UI (`http://localhost:8080`) viser dem. Opdatér `contracts/README.md`, hvis implementeringen afviger.
- [X] T044 Kør quickstart-scenarierne 1–8 lokalt med kundens testfil (ikke committet):
  - Mål preview-tiden for SC-001 og visningen af `/shows` for SC-006.
  - Kør `make test` og `make lint`.
  - Tag skærmbilleder af `/shows`, `/shows/:id`, `/shows/import`, `/opgaver/godkend`, `/opgaver/ret` og `/opgaver/tjek-up/:id`. (Udestår: tages manuelt, fordi browserværktøj ikke var tilgængeligt. API-flowet er kørt ende til ende med kundens testfil.)
  - Tjek, at farveværdier kun findes i `index.css`, at `alert` kun bruges til fejl og overskredne frister, og at ingen fil er over ca. 200 linjer.
- [X] T045 Sæt spec.md's **Status** til "Implemented", og ret spec, plan og data-model, hvor implementeringen afviger (constitution V: forældet dokumentation rettes i samme ændring).

---

## Phase 10: Ugens runde, fundament (US6, BPMN-rettelser)

**Goal**: `review_round` erstatter mandagsopgaven, og trinenes betingelser beregnes ét sted. Se spec "Session 2026-12-05 (2)", FR-031–FR-033 og data-model.md "Udvidelse: Ugens runde".

**Independent Test**: `rounds.test.js` er grøn. De gamle tests for mandagsopgaven er erstattet.

- [X] T046 [US6] Opret `backend/migrations/004_rounds.sql` præcis efter data-model.md:
  - `review_round` med trinkolonner og `CHECK` på rækkefølgen og udfaldene: hvert trins `_at` kræver det forriges, `outcome` sammen med `closed_at`, `'done'` kræver `checkups_done_at`, `'skipped'` kræver `sent_at IS NULL`, og `'up_to_date'` kræver `review_done_at IS NULL`.
  - Unikt indeks `((true)) WHERE outcome IS NULL AND sent_at IS NULL`, så der højst er én aktiv runde.
  - `show_change.round_id`, `correction.round_id` (kun agentrettelser) og `correction.notified_at`.
  - `DROP TABLE monday_task`.
  - Hændelsestyperne `round_step_approved` og `round_skipped`.

  Opdatér `backend/test/helpers.js` (`resetDb`) tilsvarende.
- [X] T047 [US6] Skriv `backend/test/rounds.test.js` (tests først) med et simuleret tidspunkt. Den skal dække:
  - Åbning mandag kl. 07, ikke før. Ingen ny runde, mens en er åben. En import åbner en runde en tirsdag.
  - Trin 1 sættes af import.
  - 0 ændringer lukker som `up_to_date`, også med åbne tjek-ups eller agentrettelser fra en tidligere runde, men aldrig efter trin 2 eller med koordinatorgodkendte, ikke sendte ændringer (C1).
  - En sendt ændring, som en import ændrer igen, mister sit `round_id` og blokerer ikke trin 5 (C2).
  - En runde på trin 5 forhindrer ikke mandagens nye runde (H1).
  - Trin 3 kan godkendes med bekræftelse, selvom en artist har åbne rettelser. Artisten udskydes, og de andre sendes (H2).
  - Uden koordinator åbner runden med administratorerne som ansvarlige, og trin 4 har en blocker (M8).
  - Hvert trin kan kun godkendes, når betingelsen er opfyldt og det forrige trin er godkendt (409 med `blockers`).
  - Afsendelse kræver trin 3 og sætter trin 4 og `round_id`, også uden klare artister (L2).
  - Runden lukker ikke, før trin 6.
  - En import efter trin 4 indgår ikke i runden.
  - "Spring over" er kun mulig før trin 4.
  - Fristen er aldrig overskredet fra start, og frister ligger altid kl. 16:00.
  - `round_step_approved` logges med actor.
- [X] T048 [US6] Opret `backend/src/repositories/rounds.js` (active, followUp, latest, open, setStep, close) og `backend/src/rounds/conditions.js`. Sidstnævnte er en ren funktion over tællinger fra repositories, der giver hvert trins `canApprove`, `blockers` på dansk, artiststatus i den fastlagte rækkefølge og frister efter data-model.md.

  I `backend/src/config/tasks.js`:
  - Omdøb til `DEADLINE_HOUR = 16` og `ROUND_OPEN_HOUR = 7`, og slet de døde konstanter (`MONDAY_*`, `REVIEW_WORKDAYS`).
  - `addWorkdays` + `atDeadlineHour` sætter alle frister til kl. 16:00.
  - Opdatér `showApproval`/`agentCheckup`-tests, der forventer det gamle klokkeslæt (L1).

  Tilføj `RESET` i `repositories/showChanges.js` med `round_id = NULL` (C2).
- [X] T049 [US6] Opret `backend/src/rounds/rounds.service.js` og `rounds.route.js`:
  - `GET /api/rounds/current` (`{ active, followUp, latest }`)
  - `POST /api/rounds/{id}/steps/{step}/approve` (`{ confirm? }`)
  - `POST /api/rounds/{id}/skip`

  409-svar har `ErrorWithBlockers` (`errors.js` udvides, så `HttpError` kan bære `blockers`).

  Alle med `requireInternal`. Godkendelse sker i én transaktion under `imports.lock`. Beskriv det i `openapi.yaml` efter `contracts/README.md` (`Round`, `ErrorWithBlockers`, `Task.round`, `Correction.kind`/`roundId`), og redigér filen på stedet (bind mount).
- [X] T050 [US6] Byt mandagsopgaven ud med runden:
  - `applyShowImport` åbner eller sikrer runden, sætter trin 1 og lukker `up_to_date` efter data-model.md.
  - `checkups.service.send` kræver en åben runde med trin 3 (ellers 409), sætter `show_change.round_id` og trin 4 og lukker aldrig runden.
  - `tasks.service` viser én opgave `round` per åben runde (aktiv og opfølgende) i stedet for `monday`/`review`, og `corrections` kun for rettelser, som ingen rundes aktive trin viser (C3).
  - Slet `tasks/mondayTask.js`, `repositories/mondayTasks.js`, `test/mondayTask.test.js` og `POST /tasks/monday/skip`.
  - Opdatér `permissions.test.js` og eksisterende tests, der brugte mandagsopgaven.

## Phase 11: BPMN-rettelser (US3, US4, US5)

- [X] T051 [US3] Ret godkendelse til artistniveau: `stage: 'coordinator'` kræver `artistId` og `showIds` og giver 409, hvis artisten har åbne koordinatorrettelser (FR-015, BPMN "Ret SystemOne og Back Office" før "Godkend shows"). Opdatér `openapi.yaml` (`oneOf`) og testene.
- [X] T052 [US4] Agentrettelser får `round_id` fra showets sendte ændringer. Koordinatorrettelser har NULL. En afvist agentrettelse følger data-model.md "Afvist agentrettelse" (H3):
  - Den genbruger en eksisterende ikke-agentgodkendt ændring (`changed`/`new`/`returned`) og sætter den til sendt.
  - Ellers indsætter den `changed` med showets seneste `import_id`, `old` = rettet og `new` = SystemOne-værdien.

  Trin 6 kræver, at trin 5's betingelse stadig holder. Det testes i en ny lille testfil, hvis `corrections.test.js` er fuld.
- [X] T053 [US5] Opret `backend/src/mail/agentCorrectionsMail.js`. Når agentens godkendelse gør artisten `checked` i runden, og artisten har åbne agentrettelser i runden med `notified_at IS NULL`, sættes `notified_at`, og efter commit sendes én mail (M2: ingen gentagne mails) til den ansvarlige koordinator (uden koordinator: alle aktive administratorer). En mailfejl logges og giver aldrig en 500. Det testes med Mailpit (FR-026).

## Phase 12: Frontend, pipeline og arbejdsflader (US3, US6)

- [X] T054 [P] [US6] Opret `frontend/src/components/RoundPipeline.jsx`:
  - Viser de seks trin i rækkefølge med status (afsluttet, aktiv, låst), hvem og hvornår, frist (overskredet i `alert`) og for det aktive trin `blockers` som kort tekst.
  - En "Godkend trin"-knap, der kun er aktiv ved `canApprove`.
  - Bruges på Overblik og `/runde`.
  - Godkendelse af trin 3 med udskudte artister kræver en bekræftelse. Den vises i panelet, ikke som en modal.

  Giv `frontend/src/components/PageHead.jsx` en kompakt variant til arbejdssider (FR-043).
- [X] T055 [US6] Opret `frontend/src/pages/RoundPage.jsx` (`/runde`): vælg aktiv eller opfølgende runde i toppen, `RoundPipeline` og det aktive trins arbejdsflade nedenunder, med én komponent per trin i `frontend/src/components/round/` (L6). `RoundPage` holdes under ca. 200 linjer.
  - Trin 1: link til import.
  - Trin 2–3: `ArtistReview`.
  - Trin 3: åbne koordinatorrettelser med "Rettet i SystemOne".
  - Trin 4: knappen "Send til agenter" med resultat.
  - Trin 5: status per artist med agent og frist.
  - Trin 6: agentrettelser med "Rettet i SystemOne". Listen kan bruges, så snart der er agentrettelser, og kun godkendelsen kræver trin 5 (M1).

  "Spring over" vises kun før trin 4. Kun `/opgaver/godkend` omdirigerer til `/runde`, mens `/opgaver/ret` viser rettelser, som ingen rundes aktive trin viser (H4). Slet `ReviewPage.jsx`, og flyt rettelseslisten fra `CorrectionsPage.jsx` til en komponent, der bruges i trin 3, trin 6 og på `/opgaver/ret`. Valgt runde og trin står i URL'en (FR-045).
- [X] T056 [US3] Opret `frontend/src/components/ArtistReview.jsx`:
  - Til venstre artistlisten fra `Round.artists` med tællere og status.
  - Til højre én artists shows i tourplanformatet, hvor ændrede felter vises som "felt: gammel → ny", og nye og manglende er markeret (FR-017).
  - Én knap "Godkend <artist> (n)", der sender `{stage:'coordinator', artistId, showIds}`. Den er deaktiveret med en forklaring, når artisten har åbne rettelser.
  - Ingen knapper per række.
  - Et klik på en række åbner `CorrectionPanel`.
  - Valgt artist står i URL'en (`?artist=`), og der er tomme og indlæsende tilstande (FR-045, M6).

  Genbrug `TourplanTable` uden inline-redigering.
- [X] T057 [P] [US4] Opret `frontend/src/components/CorrectionForm.jsx` (formularen) og `frontend/src/components/CorrectionPanel.jsx`. Panelet er et native `<dialog>`, der åbnes med `dialog.show()` og ikke `showModal()`, så listen bagved stadig kan bruges, og der ikke er tale om en modal (FR-044, M4). Det viser showets felter. Ét felt ad gangen kan rettes, med værdien fra SystemOne og en eventuel åben rettelse ved siden af (FR-041). Panelet bruges af `ArtistReview` (`checkup:false`) og `CheckupPage` (`checkup:true`). Fjern inline-redigeringen fra `TourplanTable.jsx` og `useTourplan.js`.
- [X] T058 [US5] Omskriv `frontend/src/pages/CheckupPage.jsx` til samme opbygning som gennemgangen: én artists sendte shows, rettelse via `CorrectionPanel` og én knap "Godkend tjek-up", der sender de viste `showIds`.

## Phase 13: Frontend, oprydning (US1, US2, overblik)

- [X] T059 [P] [US2] Omskriv `frontend/src/components/ShowTable.jsx` og `pages/ShowsPage.jsx` efter FR-039:
  - Én linje per show (DATO med kort ugedag, TID, ARTIST · SETUP, VENUE, BY, STATUS-mærke).
  - Grupper per måned med antal og kolonneoverskrifter, der bliver stående (`position: sticky`).
  - Venue i brødtekst, ikke overskriftsskrift. Et klik på rækken åbner showet.
  - Kun artistfilter. Overskriften "Alle shows" fjernes.

  Målet er mindst 15 shows i et skærmbillede på 1440×900 (SC-009). `FreelancerPage` bruger samme tabel. Artistfilteret står i URL'en, og der er tomme og indlæsende tilstande (M6).
- [X] T060 [P] [US2] Omskriv `frontend/src/pages/ShowPage.jsx` efter FR-040: en topline "Lørdag 22.08.2026 · 12.30 · Heden Live, Herning" med mærker, grupperne Hvornår og hvor, Optræden, Økonomi og SystemOne, kompakte freelancere, og ændringer og rettelser kun når der er nogen.
- [X] T061 [P] [US1] Omskriv forhåndsvisningen i `frontend/src/pages/ShowImportPage.jsx` efter FR-042: kun tællere, der ikke er 0, og ændringer per artist, sammenfoldet (native `<details>`). Efter "OK" føres man til `/runde`. Ved "Ajourført" vises rundens udfald.
- [X] T062 [US6] Omskriv `frontend/src/pages/TasksPage.jsx` efter FR-028: én liste med fanerne "Mine" og "Alle" (genbrug `Tabs`), hver opgave én gang med ansvarlig, frist og knappen "Fortsæt". Rundeopgaven viser en mini-pipeline (aktivt trin af 6).

  Omskriv `frontend/src/pages/OverviewPage.jsx` efter FR-038: `RoundPipeline` for den åbne runde, artiststatus, næste skridt og den seneste rundes udfald, når ingen er åben. Menuen: "Ugens runde" (`/runde`) tilføjes efter Overblik.

## Phase 13b: Redigeringsmønstre og konventioner (FR-044, FR-045)

- [X] T065 [US2] Opret redigeringssider for artist og freelancer i stedet for inline-redigering og modaler, med brødkrumme, "Gem" og "Annullér" og tilbage til detaljesiden med kvittering:
  - `frontend/src/pages/FreelancerEditPage.jsx` (`/freelancere/:id/rediger`). Flyt redigeringen ud af `FreelancersPage.jsx`.
  - `frontend/src/pages/ArtistEditPage.jsx` (`/artister/:id/rediger`) til agentvalg. Setups og personer bliver på artistsiden (som FR-044).
  - `FreelancerEditPage` henter freelanceren fra den eksisterende liste (`GET /api/freelancers`), med en `ponytail:`-kommentar om at tilføje `GET /freelancers/{id}`, hvis listen bliver stor (L5).
  - Showsiden (`ShowPage.jsx`) åbner `CorrectionPanel` med knappen "Ret show". Shows rettes altid i sidepanelet (afklaret), og der er ingen separat redigeringsside for shows.
- [X] T066 [US3] Konventioner på tværs:
  - `frontend/src/components/Breadcrumbs.jsx`, brugt på alle undersider.
  - Sidehovedet (`PageHead`) får en plads til den primære handling øverst til højre.
  - `frontend/src/components/Notice.jsx`, en kort kvittering via `aria-live`, efter gem og godkendelse.
  - Tastaturnavigation i `ArtistReview` og `CheckupPage`: pil op og ned mellem shows, Enter åbner panelet, Escape lukker.
  - "Godkend og næste" går til næste ikke-godkendte artist.
  - Bekræftelse ved afvis, slet og spring over.

  Brug kun eksisterende tokens og ingen nye dependencies.

## Phase 14: Polish

- [X] T063 Kør hele backend-suiten og lint. Tag skærmbilleder med Playwright-containeren (som i analysen) af `/`, `/runde` på hvert trin, `/shows`, `/shows/:id`, `/shows/import` og `/opgaver/tjek-up/:id` med kundens testfil. Kontrollér SC-008, SC-009 og SC-010, og at ingen side har mere end én primær handling. Kundens testfil committes ikke.
- [X] T064 Opdatér quickstart.md (scenarie 4–7 til runden), contracts/README.md (hvis implementeringen afviger) og tasks.md.

## Phase 15: Rettelsesrunde (spec Session 3, implementeret direkte uden plan)

Brugerens rettelser efter test af 002. Afgørelserne står i spec.md (Session 3), og datamodellen i data-model.md ("Udvidelse: Freelancere per show og artister sendt videre"). Lavet af tre agenter parallelt i hver sin worktree (rundeflow, freelancere per show, UX), derefter merget.

- [X] T067 [US6] Rundehistorik (FR-047): `GET /api/rounds`, `GET /api/rounds/:id`, `/runde/historik` og skrivebeskyttet lukket runde med `closedBy`.
- [X] T068 [US6] Overblik uden "Artister i runden" (FR-038).
- [X] T069 [US2] Freelancere per show (FR-048): migration `006_show_freelancers.sql`, kopi ved import og setupskift, sync per show og per artist, lås ved "Send til agenter".
- [X] T070 [US3] "Artist og setup" som dropdown i rettelsespanelet (FR-051). Setupskift giver showet det nye setups freelancere.
- [X] T071 [US3] Koordinatoren godkender en artist med rettelser. Trin 3 hedder "Ret i SystemOne" uden ny godkendelse (FR-015, FR-032).
- [X] T072 [US5] Artist uden agent sendes uden mail, og koordinatoren får "Vælg agent". En ny agent får tjek-up-mailen (FR-025).
- [X] T073 [US6] Send en tjekket artist videre per artist (FR-049): migration `005_round_artists.sql`. Godkendelse af trin 5 sender resten videre.
- [X] T074 [US5] Agenten ser og retter sine godkendte tjek-ups, indtil artisten er sendt videre. En sen rettelse mailes straks (FR-050).
- [X] T075 [US3] [US5] Fokuseret gennemgang, tjek-up og rettelsespanel (FR-051). Rodårsagen til, at listen ikke kunne rulles: en egen vandret scroll-container og et fast panel oven på listen. Nu tre kolonner og split view.
- [X] T076 [US5] Fremdriftsbar på tjek-up-siden (FR-052).
- [X] T077 Menuen grupperet i Arbejde, Data og Administration med tæller på Opgaver (FR-053).
- [X] T078 [US4] Kun den ansvarlige koordinator og administratorer markerer rettelser som rettet eller afviser dem (`requireCoordinator`, FR-020).
- [X] T079 Hierarki i rettelseslisten og showlisten: ét fokuspunkt per række, gruppens streg over gruppen, opslagsværdier dæmpet.
- [X] T080 [US2] Manuelle freelancere per show (FR-054): migration `007_show_freelancers_edited.sql`, tilføj og fjern på showet, masseopdateringen springer manuelt ændrede shows over, og showlisten har et filter.
- [X] T081 [US4] Alle rettelser står på showet, så snart de er foreslået, og holder ingen artist tilbage (constitution v3.0.0; FR-018, FR-021, FR-022, FR-024). Tilstanden `hasCorrections` er fjernet.
- [X] T082 Forklarende fyldtekst fjernet fra gennemgang, tjek-up, rettelsesliste, freelancere, afsendelse og artistsider.
- [X] T083 Hele backend-suiten (286 tests), lint og frontend-build grønne. spec.md, data-model.md, contracts/README.md, quickstart.md, plan.md, ui-guidelines.md og openapi.yaml opdateret.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1**: T001 først, derefter T002. T003 kan køre parallelt med T001–T002.
- **Phase 2**: Kræver T001. T004, T005, T007 og T008 kan køre parallelt. T006 kommer efter T004.
- **Phase 3 (US1)**:
  - Kræver Phase 2. T009 og T010 først (tests).
  - Derefter T011 og T012 parallelt → T013 → T014 → T015 → T016.
  - T017 kan køre parallelt med backend.
- **Phase 4 (US2)**: Kræver US1 (shows skal findes). T018 → T019. T020 → T021 (begge ændrer `main.jsx`).
- **Phase 5 (US3)**: Kræver US1. T022 først. T023 og T024 kan køre parallelt. T025 og T026 kan køre parallelt.
- **Phase 6 (US4)**: Kræver US3 (rettelser laves fra overblikket). T027 først → T028 → T029 → T030. T031 kan køre parallelt med T030. T032 kan køre parallelt med backend.
- **Phase 7 (US5)**: Kræver US3 og US4 (afsendelse kræver, at koordinatorens rettelser er lukket). T033 først. T034 og T035 kan køre parallelt → T036. T037 kan køre parallelt med backend.
- **Phase 8 (US6)**: Kræver US3 og US5 (T035 opretter `repositories/mondayTasks.js`). T038 først → T039 → T040. T041 kan køre parallelt.
- **Phase 9**: Kræver de leverede historier.
- **Phase 10**: T046 → T047 (tests først) → T048 → T049 → T050.
- **Phase 11**: Kræver Phase 10. T051, T052 og T053 rører forskellige services, men deler testdatabasen, så de køres i rækkefølge af én backend-agent.
- **Phase 12–13 (frontend)**: Kan bygges efter kontrakten parallelt med Phase 10–11. T054 og T057 først (komponenter), derefter T055, T056 og T058. Phase 13 (T059–T062) kan køre parallelt med Phase 12, men T062 bruger `RoundPipeline` fra T054. `main.jsx` og `Layout.jsx` ændres kun af én agent ad gangen.
- **Phase 13b**: T065 kommer efter T057 (`CorrectionForm`). T066 kommer efter T054–T061 og T065, fordi den ændrer de sider (brødkrumme og plads til handling). Delte frontendfiler (`main.jsx`, `Layout.jsx`, `PageHead.jsx`, `TourplanTable.jsx`) ændres af én agent ad gangen.
- **Phase 14**: Kræver alt.
- **Phase 15**: Kræver Phase 14. T081 ændrer reglen fra T071 og T078's tests; T080 bygger på T069.

**Delte filer (sekventielt)**: `backend/src/app.js`, `backend/openapi.yaml`, `frontend/src/main.jsx`, `frontend/src/components/Layout.jsx`, `backend/src/tasks/tasks.service.js`, `backend/src/tasks/derived.js`, `backend/src/shows/import/applyShowImport.js` og `backend/test/showApproval.test.js`.

**Backend-tests**: Alle tests deler testdatabasen. Kun én agent ad gangen må køre `make test` (eller `docker compose exec -T backend npm test`). Agenter, der arbejder parallelt, stager kun deres egne filer (`git add <stier>`, aldrig `-A`).

### Within Each User Story

Tests skrives først og fejler. Derefter repository → service → route og `openapi.yaml`, og til sidst frontend.

### Parallel Opportunities (agenter)

```text
Phase 1:  agent A: T001 → T002        agent B: T003 (fixtures)
Phase 2:  agent A: T004 → T006        agent B: T005   agent C: T007   agent D: T008
US1:      agent A: T009 → T011         agent B: T010 → T012 → T013 → T014 → T015 → T016   agent C: T017
US2:      agent A: T018 → T019         agent B: T020 → T021
US3:      agent A: T022 → T023         agent B: T024             agent C: T025 → T026
US4:      agent A: T027 → T028 → T029 → T030   agent B: T031   agent C: T032
US5:      agent A: T033 → T034          agent B: T035 → T036      agent C: T037
US6:      agent A: T038 → T039 → T040   agent B: T041
```

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 og Phase 2.
2. Phase 3 (US1). **STOP og validér** quickstart-scenarie 1 og 2. Shows kommer ind uden dubletter.

### Incremental Delivery

1. US1: import uden dubletter (MVP).
2. US2: overblikket (liste, detalje, freelancer).
3. US3: koordinatoren godkender på skærmen i stedet for print.
4. US4: rettelser samles og lukkes uden ny upload.
5. US5: agentens tjek-up og BPMN-parallellen til produktionen.
6. US6: mandagsrutinen og indstillinger.
7. Polish: rettighedsmatrix, kontrakt, målinger og dokumentation.

US1–US4 er en brugbar leverance i sig selv. US5 og US6 kan tages bagefter.

## Notes

- `[P]` betyder forskellige filer og ingen afhængighed af ufærdige opgaver.
- Én commit per logisk skridt med co-author Nola og Johanne. Der pushes aldrig.
- Prompts, der former implementeringen eller løser en væsentlig fejl, logges i ClickUp Prompt-log med "Hvem: Sylvester og co".
