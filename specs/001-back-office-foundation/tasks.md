---

description: "Tasks for 001-back-office-foundation"
---

# Tasks: Fundament for The Back Office (login, brugerhåndtering, dashboard)

**Input**: Design documents from `specs/001-back-office-foundation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/openapi.yaml, quickstart.md

**Tests**: Constitution VI kræver tests af auth, autorisation og validering. Derfor er der testopgaver for hver historie. Testene skrives før implementeringen og skal fejle først. De kører mod en rigtig PostgreSQL (`backoffice_test`) og Mailpit, uden mocks.

**Organization**: Opgaverne er grupperet efter user story, så hver historie kan bygges og testes for sig.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Kan køre parallelt (forskellige filer, ingen afhængighed af ufærdige opgaver)
- **[Story]**: US1–US4 fra spec.md

## Regler for hver opgave

- **Læs først**: constitution (`.specify/memory/constitution.md`), plan.md og den kode, der ændres.
- **Commit**: én lille commit per opgave. Beskeden slutter med præcis disse to linjer og ingen andre:
  `Co-authored-by: nola0002 <nola0002@stud.ek.dk>` og
  `Co-authored-by: johannejeils-ek <joje0006@stud.ek.dk>`.
- **Push**: aldrig.
- **Filstørrelse**: ca. 200 linjer per fil.
- **Kommentarer**: kun "hvorfor", aldrig "hvad".
- **Én kilde**: request-skemaer ligger kun i `backend/openapi.yaml`, auth-konstanter kun i `backend/src/config/auth.js`, og designtokens kun i `frontend/src/index.css` (`@theme`).
- **SQL**: kun parametriseret (`$1`), og kun i `backend/src/repositories/`.
- **Fejlsvar**: altid `{ "error": { "code", "message" } }` med en dansk besked og ingen interne detaljer.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Repo-skelet, så `make up` kan starte alle containere.

- [ ] T001 Opret `.gitignore` (`node_modules/`, `dist/`, `.env`, `coverage/`) og `.env.example` i roden. `.env.example` indeholder kun nøgler, ingen værdier: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `TEST_DATABASE_URL`, `NODE_ENV`, `PORT`, `AUTH_DEV_LOGIN`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, `LOGIN_CODE_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `FRONTEND_ORIGIN`, `MAILPIT_API_URL`. Hver nøgle får en kort kommentar om formålet.
- [ ] T002 [P] Opret `backend/package.json`:
  - `"type": "module"`, `engines.node >=26`.
  - Dependencies: `express@^5`, `pg@^8`, `express-openapi-validator@^5.6`, `helmet@^8`, `cors@^2`, `express-rate-limit@^8`, `nodemailer@^10`.
  - Scripts: `start` = `node src/server.js`, `migrate` = `node src/db/migrate.js`, `test` = `node --test --test-concurrency=1 test/`.

  Opret også `backend/Dockerfile` (`node:26-alpine`, `npm ci`, `CMD npm start`) og `backend/.dockerignore`.
- [ ] T003 [P] Opret frontend-skelettet:
  - `frontend/package.json` med `react@^19`, `react-dom@^19`, `react-router@^8`, `@fontsource/dm-mono`, `@fontsource/inter-tight`, og som devDependencies `vite@^8`, `@vitejs/plugin-react@^6`, `tailwindcss@^4`, `@tailwindcss/vite@^4`. Scripts: `dev` = `vite --host`, `build` = `vite build`.
  - `frontend/vite.config.js` med `react()` og `tailwindcss()`, `server.proxy['/api']` til `http://backend:3000` og port 5173.
  - `frontend/index.html` med `lang="da"`.
  - `frontend/Dockerfile` (`node:26-alpine`, `npm ci`, `CMD npm run dev`) og `frontend/.dockerignore`.
- [ ] T004 [P] Opret `db/init/01-test-db.sql` med `CREATE DATABASE backoffice_test;`. Den køres automatisk af postgres-imaget første gang.
- [ ] T005 Opret `docker-compose.yml` med fem services, der læser `.env`:
  - **db**: `postgres:18-alpine`. Healthcheck `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB`. Navngivet volume `pgdata` mountet på `/var/lib/postgresql`, **ikke** `/var/lib/postgresql/data` (gælder fra PostgreSQL 18). `./db/init` mountet på `/docker-entrypoint-initdb.d`.
  - **backend**: build `./backend`, `depends_on: db: condition: service_healthy`, port 3000, src-mount til udvikling.
  - **frontend**: build `./frontend`, port 5173, src-mount.
  - **mailpit**: `axllent/mailpit`, port 1025 og 8025.
  - **swagger**: `swaggerapi/swagger-ui` med `SWAGGER_JSON=/spec/openapi.yaml`, `./backend/openapi.yaml` mountet på `/spec/openapi.yaml:ro` og port 8080.

  Afhænger af T001–T004.
- [ ] T006 Opret `Makefile` som eneste indgang. Mål:
  - `up`: `docker compose up -d --build`
  - `down`
  - `reset`: `down -v`
  - `logs`
  - `migrate`: `docker compose exec backend npm run migrate`
  - `test`: `docker compose exec backend sh -c 'DATABASE_URL=$$TEST_DATABASE_URL npm test'`. `$$` gør, at variablen læses inde i containeren fra `.env`.
  - `lint`: `npx eslint .`

  Alle mål er `.PHONY`.
- [ ] T007 [P] Opret root-`package.json` (private, kun devDependencies `eslint@^10`, `globals`, `eslint-plugin-react-hooks@^7`) og `eslint.config.js`. Den flade config skal have node-globals for `backend/**`, browser-globals og JSX for `frontend/**`, `reactHooks.configs.flat.recommended` for frontend og ignorere `**/dist`, `**/node_modules` og `docs/design/**`.
- [ ] T008 Flyt kontrakten med `git mv specs/001-back-office-foundation/contracts/openapi.yaml backend/openapi.yaml`, så der kun findes ét eksemplar. Opret `specs/001-back-office-foundation/contracts/README.md` med én linje: "Kontrakten ligger i `backend/openapi.yaml`."

**Checkpoint**: `make up` starter db, mailpit og swagger, og http://localhost:8080 viser API'et. Backend og frontend kan fejle, indtil Phase 2 er færdig.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database, sessioner, rettigheder, fejlhåndtering og app-skal. Alle user stories bygger på det.

**⚠️ CRITICAL**: Ingen user story kan påbegyndes, før denne fase er færdig.

### Backend

- [ ] T009 Skriv `backend/migrations/001_init.sql` præcis efter data-model.md, med tabellerne nedenfor. Ingen afledte kolonner (ingen `expires_at`, ingen `is_valid`).
  - `role (id smallint PK, key text UNIQUE NOT NULL, name text NOT NULL)`, seedet med `(1,'admin','Administrator')` og `(2,'employee','Medarbejder')`.
  - `app_user`:
    - `id bigint GENERATED ALWAYS AS IDENTITY PK`
    - `kind text NOT NULL CHECK (kind IN ('employee','freelancer'))`
    - `email text NOT NULL UNIQUE CHECK (email = lower(email))`
    - `name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200)`
    - `is_active boolean NOT NULL DEFAULT true`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (id, kind)`
  - `employee (user_id bigint PK, kind text NOT NULL DEFAULT 'employee' CHECK (kind='employee'), role_id smallint NOT NULL REFERENCES role(id))`, med `FOREIGN KEY (user_id, kind) REFERENCES app_user(id, kind) ON DELETE CASCADE`.
  - `freelancer (user_id bigint PK, kind text NOT NULL DEFAULT 'freelancer' CHECK (kind='freelancer'), phone text NOT NULL CHECK (phone ~ '^\+?[0-9 ]{6,30}$'))`, med en tilsvarende composite FK.
  - `login_code`, med indeks på `(freelancer_user_id, created_at DESC)`:
    - `id bigint identity PK`
    - `freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE`
    - `code_hash bytea NOT NULL`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `failed_attempts smallint NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0)`
    - `used_at timestamptz NULL`
  - `session`, med indeks på `user_id`:
    - `id bigint identity PK`
    - `token_hash bytea NOT NULL UNIQUE`
    - `user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE`
    - `created_at` og `last_seen_at timestamptz NOT NULL DEFAULT now()`
  - `security_event_type (id smallint PK, key text UNIQUE NOT NULL)`, seedet med de 10 nøgler fra data-model.md.
  - `security_event`:
    - `id bigint identity PK`
    - `type_id smallint NOT NULL REFERENCES security_event_type(id)`
    - `occurred_at timestamptz NOT NULL DEFAULT now()`
    - `actor_user_id` og `subject_user_id bigint NULL REFERENCES app_user(id) ON DELETE SET NULL`
- [ ] T010 [P] Opret `backend/src/db/pool.js`. Den eksporterer en `pg.Pool` fra `DATABASE_URL`, `query(text, params)` og `withTransaction(fn)` (BEGIN/COMMIT/ROLLBACK med client release i `finally`).
- [ ] T011 Opret `backend/src/db/migrate.js`. Den opretter `schema_migrations(name text PK, applied_at timestamptz DEFAULT now())`, kører hver ny fil i `backend/migrations/` i sorteret rækkefølge, hver i sin egen transaktion, og eksporterer `migrate()`. Køres den direkte, migrerer den og afslutter. Afhænger af T010.
- [ ] T012 [P] Opret `backend/src/config/env.js`:
  - Læser og validerer env og eksporterer et frosset `config`-objekt.
  - Kræver `DATABASE_URL`, `LOGIN_CODE_SECRET` (mindst 32 tegn), `FRONTEND_ORIGIN`, `SMTP_HOST`, `SMTP_PORT` og `MAIL_FROM`.
  - `authDevLogin = AUTH_DEV_LOGIN === 'true'`.
  - **Kaster en fejl, hvis `NODE_ENV === 'production'` og `authDevLogin`** (FR-008).
  - Eksportér funktionen `loadConfig(env)`, så den kan testes.

  Opret også `backend/src/config/auth.js` med konstanterne `CODE_TTL_MIN = 10`, `CODE_MAX_ATTEMPTS = 5`, `CODE_REQUESTS_PER_WINDOW = 3`, `CODE_REQUEST_WINDOW_MIN = 15`, `SESSION_IDLE_HOURS = 8`, `SESSION_TOUCH_SECONDS = 60` og `SESSION_COOKIE = 'bo_session'`.
- [ ] T013 [P] Opret `backend/src/http/errors.js`:
  - `HttpError(status, code, message)`.
  - `errorHandler`: mapper express-openapi-validator-fejl (`err.status` 400, 404 eller 405) til `{error:{code:'bad_request', message:'Ugyldigt input'}}`, og en `HttpError` til sin egen form.
  - Alt andet bliver 500 `internal` med teksten "Der skete en fejl". Fejlen logges server-side uden request body.
- [ ] T014 [P] Opret `backend/src/repositories/securityEvents.js` med `record(client, typeKey, { actorUserId, subjectUserId })`. Den laver `INSERT … SELECT id FROM security_event_type WHERE key = $1`.
- [ ] T015 [P] Opret `backend/src/repositories/users.js` (fælles for begge brugertyper) med:
  - `findActiveByEmail(client, email, kind)`
  - `findMe(client, userId)`: id, kind, name, email og rollens `key` via LEFT JOIN employee og role.
  - `setActive(client, userId, isActive)`

  Opret også `backend/src/repositories/sessions.js` med:
  - `insert(client, tokenHash, userId)`
  - `findValid(client, tokenHash, idleHours)`: én query, der joiner `app_user` med `is_active = true` og `last_seen_at > now() - make_interval(hours => $2)`, og returnerer session-id, user_id, kind, `role_key` og `last_seen_at`.
  - `touch(client, sessionId)`
  - `deleteByToken`
  - `deleteByUser`
- [ ] T016 Opret `backend/src/http/session.js`:
  - `startSession(res, userId)`: token = `randomBytes(32)`. Gem `sha256(token)`. Sæt cookien `bo_session` med base64url-token, `httpOnly`, `sameSite:'strict'`, `secure: NODE_ENV==='production'` og `path:'/'`.
  - `requireAuth`: læser cookien med en lille parser af `req.headers.cookie`, kalder `sessions.findValid`, opdaterer `touch` kun hvis `last_seen_at` er ældre end `SESSION_TOUCH_SECONDS`, og sætter `req.user = { id, kind, role }`. Ellers 401 `unauthorized`.
  - `endSession(req, res)`: sletter sessionen og rydder cookien.

  Afhænger af T012 og T015.
- [ ] T017 [P] Opret `backend/src/http/authorize.js` med `requireInternal` (`kind === 'employee'`, ellers 403 `forbidden`), `requireAdmin` (`role === 'admin'`, ellers 403) og `requireFreelancer`. Rettighedstabellen i spec.md er sandheden.
- [ ] T018 [P] Opret `backend/src/users/me.route.js` (`GET /api/me` med `requireAuth` og `users.findMe`) og `backend/src/auth/logout.route.js` (`POST /api/auth/logout` med `requireAuth` og `endSession`, logger `logout` og svarer 204).
- [ ] T019 Opret `backend/src/app.js` som `createApp(config)`, med middleware i denne rækkefølge:
  1. `helmet()`
  2. `cors({ origin: config.frontendOrigin, credentials: true })`
  3. `express.json({ limit: '10kb' })`
  4. `rateLimit({ windowMs: 15*60*1000, limit: 20 })` på `/api/auth`, med kommentaren `// ponytail: in-memory store, skift til delt store ved flere instanser`
  5. `OpenApiValidator.middleware({ apiSpec: 'openapi.yaml', validateRequests: true, validateResponses: false })`
  6. `GET /api/health` (`SELECT 1`, ellers 503)
  7. Routes. Dev-login mountes kun hvis `config.authDevLogin`.
  8. `errorHandler`

  Afhænger af T012–T018.
- [ ] T020 Opret `backend/src/bootstrap/initialAdmin.js`. I én transaktion: findes der ingen aktiv administrator, oprettes `INITIAL_ADMIN_EMAIL` (lowercase) og `INITIAL_ADMIN_NAME` som `app_user` og `employee` med `role_id` for `'admin'`. Mangler env, kastes en klar fejl. Det må gerne køre flere gange.

  Opret også `backend/src/server.js`, som kører `loadConfig` → `migrate()` → `ensureInitialAdmin()` → `createApp().listen(PORT)`.
- [ ] T021 Opret `backend/test/helpers.js`:
  - `startTestApp()`: `createApp` på port 0 mod `TEST_DATABASE_URL`, efter migrationer.
  - `resetDb()`: `TRUNCATE app_user, session, login_code, security_event RESTART IDENTITY CASCADE`. Opslagstabellerne bevares.
  - `createEmployee({role})` og `createFreelancer()`: direkte via SQL.
  - `loginAs(user)`: dev-login for interne, kodeflow for freelancere. Returnerer en cookie-header.
  - `clearMail()` og `latestCode(email)`: via `MAILPIT_API_URL`, `DELETE /api/v1/messages` og `GET /api/v1/message/latest`.
  - `api(baseUrl, cookie)`: en lille fetch-hjælper.

### Frontend

- [ ] T022 [P] Opret `frontend/src/index.css`:
  - `@import "tailwindcss";` og et `@theme` med farverne fra mockuppen: `--color-paper: #fffdf7`, `--color-ink: #000`, `--color-muted: #6b6a66`, `--color-soft: #ece9df`, `--color-canvas: #f2efe5`, `--color-mint: #b9fbc0` og `--color-alert: #ff4f2b`.
  - Kommentar på alert: "kun til ting der kræver handling".
  - `--font-display: "Inter Tight", …` og `--font-mono: "DM Mono", …`.
  - Base-lag: body bruger mono, 13px, uppercase og tabular-nums, ligesom mockuppen.

  Det er det **eneste** sted, der må være farveværdier.
- [ ] T023 [P] Opret `frontend/src/api.js` med `api(path, {method, body})`:
  - Bruger fetch med `credentials: 'same-origin'` og JSON.
  - Ved fejl kastes `ApiError {status, code, message}` med serverens danske `message`.
  - Ved 401 udenfor `/api/me` sendes brugeren til `/login`.
- [ ] T024 [P] Opret komponenterne `Logo.jsx`, `Button.jsx`, `Field.jsx`, `Tabs.jsx`, `EmptyState.jsx` og `ErrorText.jsx` i `frontend/src/components/`. Logoet kopieres som asset fra `docs/design/mockup/logo.svg` til `frontend/public/logo.svg`. Mockuppens kode må ikke kopieres, og der må kun bruges theme-tokens (ingen hex-værdier).
- [ ] T025 Opret `frontend/src/auth/useMe.js` (henter `/api/me`, returnerer `{me, loading}`).

  Opret også `frontend/src/main.jsx` med fontimport (`@fontsource/dm-mono/400.css`, `/500.css` og `@fontsource/inter-tight/600.css`, `/800.css`) og routeren fra `react-router`:
  - `/login`
  - `/` (interne)
  - `/freelancere` (interne)
  - `/medarbejdere` (kun administrator)
  - `/mine-shows` (freelancer)

  Opret en `RequireUser({kind, role})`-guard, der sender brugeren til `/login` eller til sin egen forside.

  Opret `frontend/src/components/Layout.jsx`:
  - Sidebar med logo og menu efter rolle (Overblik, Freelancere, Medarbejdere kun for admin).
  - Boksen "Logget ind som" med navn og rolle.
  - "Log ud"-knap (`POST /api/auth/logout` → `/login`).

  Afhænger af T022–T024.

**Checkpoint**: `make up` starter alt, `GET /api/health` giver 200, og der findes en administrator i databasen. `make test` kører (tom suite) og `make lint` er grøn.

---

## Phase 3: User Story 1 - Medarbejder logger ind og ser dashboardet (Priority: P1) 🎯 MVP

**Goal**: Den første administrator kan logge ind lokalt, se dashboardet og logge ud.

**Independent Test**: Quickstart-scenarie 1, 2 og 8.

### Tests for User Story 1

- [ ] T026 [P] [US1] Skriv `backend/test/devLogin.test.js`. Den skal dække:
  - Dev-login med ukendt mail giver 401 med en neutral besked, og ingen bruger oprettes.
  - Dev-login for en deaktiveret medarbejder giver 401.
  - Dev-login med en freelancers mail giver 401.
  - En aktiv medarbejder får 204 og `Set-Cookie` med `HttpOnly` og `SameSite=Strict`, og `GET /api/me` returnerer `kind:'employee'` og `role`.
  - Efter `POST /api/auth/logout` giver `GET /api/me` 401.
  - `loadConfig({NODE_ENV:'production', AUTH_DEV_LOGIN:'true', …})` kaster en fejl.
  - Når appen er lavet med `authDevLogin:false`, giver `POST /api/auth/dev-login` 404.
  - Første administrator: `ensureInitialAdmin()` to gange giver præcis én administrator.

### Implementation for User Story 1

- [ ] T027 [US1] Opret `backend/src/auth/employee/devLogin.route.js` med `POST /api/auth/dev-login`:
  - Normaliserer mailen og kalder `users.findActiveByEmail(email,'employee')`.
  - Findes medarbejderen: `startSession`, `login_succeeded` og 204.
  - Ellers: `login_failed` uden subject og 401 med teksten "Du har ikke adgang. Kontakt en administrator."
- [ ] T028 [US1] Opret `frontend/src/pages/LoginPage.jsx` (medarbejder-fanen):
  - Fanerne "Medarbejder" og "Freelancer".
  - Overskriften "Godmorgen.", plus teksten "Brug den samme konto som til Outlook og Teams."
  - En deaktiveret knap "Log ind med Microsoft" med teksten "Kommer snart".
  - Når `import.meta.env.DEV` er sand: et felt "Log ind (udvikling)" med mail, som sender `POST /api/auth/dev-login` og derefter går til `/`. Backend er den reelle spærre, og flaget skjuler kun feltet.
  - Fejlbeskeden fra API'et vises.
- [ ] T029 [P] [US1] Opret `frontend/src/pages/OverviewPage.jsx` med en `EmptyState`-tekst: "Her kommer shows, tourplaner og opgaver. Det bygges i de næste features." Den må ikke vise opdigtede data.

**Checkpoint**: US1 virker fra ende til anden. Det er MVP'en.

---

## Phase 4: User Story 2 - Administrator håndterer medarbejdere og roller (Priority: P2)

**Goal**: En administrator registrerer medarbejdere, ændrer roller og deaktiverer dem. Der kan aldrig være 0 aktive administratorer.

**Independent Test**: Quickstart-scenarie 3 og 4.

### Tests for User Story 2

- [ ] T030 [P] [US2] Skriv `backend/test/employees.test.js`. Den skal dække:
  - Administratoren opretter en medarbejder og får 201. Den nye medarbejder kan logge ind.
  - Samme mail med andre store og små bogstaver giver 409.
  - En mail, der tilhører en freelancer, giver 409.
  - En rolleændring gælder fra næste forespørgsel.
  - Deaktivering gør, at den deaktiveredes eksisterende cookie giver 401 med det samme.
  - Den eneste administrator kan ikke ændre sin egen rolle eller deaktivere sig selv (409). Med to administratorer er det tilladt.
  - En almindelig medarbejder får 403 på `POST /api/employees`.
  - En ukendt property i body giver 400.

### Implementation for User Story 2

- [ ] T031 [US2] Opret `backend/src/repositories/employees.js`:
  - `list(client)`: join med `app_user` og `role`, sorteret efter navn.
  - `insert(client, {name, email, roleKey})`: indsætter i `app_user` (kind `'employee'`) og `employee` med `role_id` fra `role.key`.
  - `update(client, id, {name, roleKey})`
  - `lockActiveAdmins(client)`: `SELECT … FROM employee JOIN app_user … WHERE role key='admin' AND is_active FOR UPDATE`.
  - `findById(client, id)`
- [ ] T032 [US2] Opret `backend/src/users/employees.service.js`. Alt sker i `withTransaction`:
  - Mailen normaliseres (`trim().toLowerCase()`).
  - Postgres-fejl `23505` bliver til 409 "Mailen er allerede i brug".
  - Ved degradering eller deaktivering af en administrator: `lockActiveAdmins`. Bliver resultatet 0, afvises det med 409 "Der skal være mindst én aktiv administrator".
  - Ved deaktivering: `users.setActive(false)` og `sessions.deleteByUser`.
  - Sikkerhedshændelser: `user_created`, `user_updated`, `role_changed`, `user_deactivated` og `user_reactivated`, med `actorUserId = req.user.id`.
- [ ] T033 [US2] Opret `backend/src/users/employees.route.js` (`GET`, `POST /api/employees` og `PATCH /api/employees/:id`, alle med `requireAuth` og `requireAdmin`, 404 hvis id ikke findes) og mount den i `backend/src/app.js`.
- [ ] T034 [P] [US2] Opret `frontend/src/pages/EmployeesPage.jsx`:
  - Tabel med Navn, Mail, Rolle og Status.
  - Formularen "Ny medarbejder" med navn, mail og rolle-select.
  - Ret rolle inline.
  - Knapperne "Deaktivér" og "Genaktivér".
  - Serverens fejlbesked vises.

  Rød (`alert`) bruges kun til fejl, der kræver handling.

**Checkpoint**: US1 og US2 virker hver for sig.

---

## Phase 5: User Story 3 - Medarbejder håndterer freelancere (Priority: P3)

**Goal**: Interne registrerer, retter og deaktiverer freelancere. Kun administratorer kan slette permanent (GDPR).

**Independent Test**: Quickstart-scenarie 5, første del, og scenarie 7.

### Tests for User Story 3

- [ ] T035 [P] [US3] Skriv `backend/test/freelancers.test.js`. Den skal dække:
  - En medarbejder opretter en freelancer og får 201.
  - En mail, der tilhører en medarbejder, giver 409.
  - En ugyldig telefon giver 400.
  - PATCH af telefon og navn giver 200.
  - Deaktivering sletter freelancerens sessioner.
  - En medarbejder får 403 på DELETE.
  - En administrator får 204 på DELETE. Bagefter er `app_user`-rækken væk, og `security_event`-rækker, der pegede på freelanceren, har `subject_user_id IS NULL`.

### Implementation for User Story 3

- [ ] T036 [US3] Opret `backend/src/repositories/freelancers.js` med `list`, `insert` (`app_user` med kind `'freelancer'` og `freelancer` med phone), `update(client, id, {name, email, phone})`, `findById` og `remove(client, id)` (`DELETE FROM app_user WHERE id=$1 AND kind='freelancer'`).
- [ ] T037 [US3] Opret `backend/src/users/freelancers.service.js`:
  - Mailen normaliseres, og `23505` bliver til 409.
  - Deaktivering sletter sessioner.
  - Sletning sker i én transaktion: først `freelancer_deleted`, derefter DELETE. Hændelsens subject bliver NULL via `SET NULL`.
  - Hændelserne `user_created`, `user_updated`, `user_deactivated` og `user_reactivated` logges.
- [ ] T038 [US3] Opret `backend/src/users/freelancers.route.js` og mount den i `app.js`:
  - `GET`, `POST /api/freelancers` og `PATCH /api/freelancers/:id` med `requireAuth` og `requireInternal`.
  - `DELETE /api/freelancers/:id` med `requireAuth` og `requireAdmin`.
- [ ] T039 [P] [US3] Opret `frontend/src/pages/FreelancersPage.jsx`:
  - Tabel med Navn, Mail, Telefon og Status.
  - Formularen "Ny freelancer".
  - Ret en freelancer.
  - "Deaktivér" og "Genaktivér".
  - "Slet permanent", som kun vises for administrator og kræver bekræftelse ("Alle oplysninger om personen slettes og kan ikke gendannes").

**Checkpoint**: US1, US2 og US3 virker hver for sig.

---

## Phase 6: User Story 4 - Freelancer logger ind med kode på mail (Priority: P4)

**Goal**: En freelancer skriver sin mail, modtager en 6-cifret kode og logger ind på "Mine shows".

**Independent Test**: Quickstart-scenarie 5, anden del, og scenarie 6.

### Tests for User Story 4

- [ ] T040 [P] [US4] Skriv `backend/test/freelancerLogin.test.js`. Den skal dække:
  - En kodeanmodning giver 202, og Mailpit modtager en mail med 6 cifre.
  - Verificering giver 204 og cookie, og `/api/me` returnerer `kind:'freelancer'`.
  - Samme kode igen giver 401.
  - 5 forkerte koder giver bagefter 401 også for den rigtige kode.
  - En ny kode ugyldiggør den gamle.
  - Den 4. anmodning inden for 15 minutter giver 202, men ingen ny mail.
  - En ukendt mail, en deaktiveret freelancer og en medarbejders mail giver alle 202 uden mail.
  - En kode ældre end 10 minutter giver 401. Sæt `created_at` tilbage via SQL.
  - En freelancer får 403 på `GET /api/freelancers` og `GET /api/employees`.
  - `security_event` indeholder `login_code_requested` og `login_succeeded`, men aldrig koden.

### Implementation for User Story 4

- [ ] T041 [P] [US4] Opret `backend/src/repositories/loginCodes.js` med:
  - `insert(client, freelancerId, codeHash)`
  - `latest(client, freelancerId)`
  - `countSince(client, freelancerId, minutes)`
  - `incrementFailed(client, id)`
  - `markUsed(client, id)`
  - `deleteOlderThan(client, hours)`
- [ ] T042 [P] [US4] Opret `backend/src/mail/sendMail.js`. Det er det eneste mailmodul: én nodemailer-transport fra `SMTP_HOST`/`SMTP_PORT` og `sendMail({to, subject, text})`. Opret også `backend/src/mail/loginCodeMail.js`, der bygger den danske tekst: "Din kode til The Back Office er 123456. Den virker i 10 minutter." Koden må aldrig logges.
- [ ] T043 [US4] Opret `backend/src/auth/freelancer/code.service.js`.

  `requestCode(email)`:
  - Mailen normaliseres. Kun aktive freelancere går videre.
  - Er grænsen `countSince ≥ CODE_REQUESTS_PER_WINDOW` nået, sendes der ingen mail.
  - Ellers: `deleteOlderThan(24)`, ny kode med `crypto.randomInt(0, 1_000_000)` nulfyldt til 6 cifre, gem `HMAC-SHA256(code, LOGIN_CODE_SECRET)`, send mail og log `login_code_requested`.
  - For ukendt, deaktiveret eller intern mail beregnes HMAC alligevel, så svartiden er ens.
  - Returnerer altid uden at afsløre resultatet.

  `verifyCode(email, code)`:
  - Henter `latest`. Gyldig betyder `used_at IS NULL`, `failed_attempts < CODE_MAX_ATTEMPTS` og alder under `CODE_TTL_MIN`.
  - Sammenligning med `timingSafeEqual`.
  - Forkert kode: `incrementFailed` og `login_failed`, derefter 401 "Koden er forkert eller udløbet".
  - Rigtig kode: `markUsed`, `startSession` og `login_succeeded`.
- [ ] T044 [US4] Opret `backend/src/auth/freelancer/code.route.js` med `POST /api/auth/freelancer/code` (svarer altid 202) og `POST /api/auth/freelancer/verify` (204 eller 401), og mount den i `app.js`.
- [ ] T045 [US4] Udvid `frontend/src/pages/LoginPage.jsx` med freelancer-fanen:
  - Trin 1: feltet "Din e-mail" og knappen "Send kode" med teksten "Ingen kode at huske. Vi sender en engangskode til din mail."
  - Trin 2: feltet "Kode" (`inputmode="numeric"`, `autocomplete="one-time-code"`, maxlength 6), knappen "Log ind", linket "Send ny kode" og noten "[•] Koden virker i 10 minutter".
  - Ved success sendes brugeren til `/mine-shows`.
  - Hjælpelinjen: "Ikke på listen? Kontakt din produktionsleder".
- [ ] T046 [P] [US4] Opret `frontend/src/pages/MyShowsPage.jsx`. Den viser freelancerens navn, "Log ud" og `EmptyState` med teksten "Du har ingen shows endnu. Når du bliver booket, kan du se dem her."

**Checkpoint**: Alle fire historier virker hver for sig.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T047 Skriv `backend/test/permissions.test.js` (SC-005). Lav én tabel over alle beskyttede endpoints i `backend/openapi.yaml` × {anonym, freelancer, medarbejder, administrator}, med forventet status (401, 403 eller tilladt) efter tabellen "Rettigheder" i spec.md. Gennemløb den i en løkke.
- [ ] T048 [P] Opret `.github/workflows/ci.yml`. Det er ét workflow:
  - Kører på `push: branches: [main]` og `pull_request`.
  - `paths-ignore: ['docs/**', 'specs/**', '**/*.md']`.
  - `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`.
  - Job: services `postgres:18-alpine` (opretter `backoffice_test` via env `POSTGRES_DB`) og `axllent/mailpit`.
  - Trin: `npm ci` i roden og i backend, `npx eslint .` og `npm test` i backend med test-env.
- [ ] T049 [P] Skriv `README.md` (hvad projektet er, kopiér `.env.example` til `.env`, og `make up`) og `CLAUDE.md` (højst 10 linjer, med henvisninger til constitution, spec-mappen og quickstart). Intet andet.
- [ ] T050 Kør alle scenarier i `specs/001-back-office-foundation/quickstart.md` manuelt efter `make reset && make up`. Ret fejl ved rodårsagen. Ret quickstart i samme commit, hvis den afviger fra virkeligheden.
- [ ] T051 Kør et oprydningstjek og ret fundene:
  - Ingen fil over ca. 200 linjer uden begrundelse.
  - Ingen hex-farver uden for `frontend/src/index.css`.
  - Ingen `fonts.googleapis`.
  - Ingen SQL uden for `repositories/`.
  - Ingen `console.log` af request bodies eller koder.
  - `make lint` og `make test` er grønne.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: T002, T003, T004 og T007 kan køre parallelt. T005 kræver T001–T004. T006 kræver T005. T008 kan køre når som helst i fasen.
- **Phase 2 (Foundational)**:
  - Kræver Phase 1 og blokerer alle historier.
  - T010, T012, T013, T014, T015, T017, T018, T022, T023 og T024 kan køre parallelt efter T009.
  - T011 kræver T010. T016 kræver T012 og T015. T019 kræver T012–T018. T020 kræver T011 og T019. T021 kræver T019 og T020. T025 kræver T022–T024.
- **Phase 3–6 (US1–US4)**:
  - Kræver alle Phase 2. US1 → US2 → US3 → US4 i prioriteret rækkefølge, men de kan også køre parallelt.
  - Eneste delte filer er `backend/src/app.js` (én mount-linje per historie) og `frontend/src/pages/LoginPage.jsx` (US1 opretter den, US4 udvider den).
  - US4's tests bruger `createFreelancer()` fra helpers og er ikke afhængige af US3's routes.
- **Phase 7**: Kræver de historier, der skal leveres.

### Within Each User Story

- Tests skrives først og fejler. Derefter repository → service → route og mount, og til sidst frontend-siden.

### Parallel Opportunities (agenter)

```text
Phase 1:  agent A: T002 (backend-skelet)   agent B: T003 (frontend-skelet)   agent C: T004 + T007
Phase 2:  agent A: T009→T010→T011→T020 (db)
          agent B: T012, T013, T014, T015→T016, T017, T018 → T019 (http-skal)
          agent C: T022, T023, T024 → T025 (frontend-skal)
US2/US3:  agent A: T030→T031→T032→T033 (backend US2)   agent B: T034 (EmployeesPage)
          agent C: T035→T036→T037→T038 (backend US3)   agent D: T039 (FreelancersPage)
US4:      agent A: T040, T041, T042 → T043 → T044      agent B: T045, T046
```

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 og Phase 2.
2. Phase 3 (US1). **STOP og validér** quickstart-scenarie 1, 2 og 8.
3. Commit og vis det til gruppen.

### Incremental Delivery

1. Fundament og US1 er MVP'en: man kan logge ind og se dashboardet.
2. US2: holdet kan få adgang.
3. US3: freelancere kan registreres.
4. US4: freelancere kan logge ind.
5. Polish: rettighedsmatrix-test, CI og README.

## Notes

- `[P]` betyder forskellige filer og ingen afhængighed af ufærdige opgaver.
- Hver opgave giver én lille commit med co-author Nola og Johanne. Der pushes aldrig.
- Prompts, der former implementeringen eller løser en væsentlig fejl, logges i ClickUp Prompt-log med "Hvem: Sylvester og co".
