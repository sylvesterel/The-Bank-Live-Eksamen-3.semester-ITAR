---

description: "Tasks for 001-back-office-foundation"
---

# Tasks: Fundament for The Back Office (login, brugerhåndtering, dashboard)

**Input**: Design documents from `specs/001-back-office-foundation/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/openapi.yaml (flyttes til `backend/openapi.yaml` i T001), quickstart.md

**Tests**: Constitution VI kræver tests af auth, autorisation og validering. Derfor er der testopgaver for hver historie. Testene skrives før implementeringen og skal fejle først. De kører mod en rigtig PostgreSQL (`backoffice_test`) og Mailpit, uden mocks.

**Organization**: Opgaverne er grupperet efter user story, så hver historie kan bygges og testes for sig.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Kan køre parallelt (forskellige filer, ingen afhængighed af ufærdige opgaver)
- **[Story]**: US1–US4 fra spec.md

## Regler for hver opgave

- **Læs først**: constitution (`.specify/memory/constitution.md`, v2.2.1), plan.md (især "Sikkerhedsdetaljer"), research.md og den kode, der ændres.
- **Commit**: én commit per logisk skridt, mindst én per opgave. Beskeden slutter med præcis disse to linjer og ingen andre:
  `Co-authored-by: nola0002 <nola0002@stud.ek.dk>` og
  `Co-authored-by: johannejeils-ek <joje0006@stud.ek.dk>`.
- **Push**: aldrig.
- **Filstørrelse**: ca. 200 linjer per fil.
- **Kommentarer**: kun "hvorfor", aldrig "hvad".
- **Én kilde**: request-skemaer ligger kun i `backend/openapi.yaml`. Auth- og rate-limit-konstanter ligger kun i `backend/src/config/auth.js`. Env læses kun i `backend/src/config/env.js`. Designtokens ligger kun i `frontend/src/index.css` (`@theme`). Rollers visningsnavne kommer kun fra `role.name` via API'et.
- **SQL**: kun parametriseret (`$1`) og kun i `backend/src/repositories/`. Undtagelser er migrationer, `db/migrate.js`, health-checket og test-hjælperne.
- **Lag**: routes klarer kun HTTP, services klarer forretningslogik og transaktioner, og repositories klarer SQL. Services sætter aldrig cookies.
- **Fejlsvar**: altid `{ "error": { "code", "message" } }` med en dansk besked og ingen interne detaljer.
- **Lockfiles**: når en `package.json` ændres, genereres `package-lock.json` i en container og committes:
  `docker run --rm -v "$PWD/<dir>":/app -w /app node:26-alpine npm install --package-lock-only`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Repo-skelet, så `make up` kan starte alle containere.

- [X] T001 Flyt kontrakten med `git mv specs/001-back-office-foundation/contracts/openapi.yaml backend/openapi.yaml`, så der kun findes ét eksemplar. Opret `specs/001-back-office-foundation/contracts/README.md` med linjen "Kontrakten ligger i `backend/openapi.yaml`." Ret linket i `quickstart.md` til `../../backend/openapi.yaml`. Omdøb den tomme `readme.md` med `git mv readme.md README.md` (indholdet skrives i T050).
- [X] T002 [P] Opret `.gitignore` (`node_modules/`, `dist/`, `.env`, `coverage/`) og `.env.example`. `.env.example` indeholder kun nøgler, ingen værdier, og en kort kommentar om formålet med hver: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `LOGIN_CODE_SECRET` (mindst 32 tegn), `INITIAL_ADMIN_EMAIL` og `INITIAL_ADMIN_NAME`. Alle andre variabler er faste udviklingsværdier i `docker-compose.yml` (T006).
- [X] T003 [P] Opret `backend/package.json`:
  - `"type": "module"`, `"engines": {"node": ">=26"}`.
  - Dependencies: `express@^5`, `pg@^8`, `express-openapi-validator@^5.6`, `helmet@^8`, `cors@^2`, `express-rate-limit@^8`, `nodemailer@^10`.
  - Scripts: `start` = `node src/server.js`, `dev` = `node --watch src/server.js`, `migrate` = `node src/db/migrate.js`, `test` = `node --import ./test/env.js --test --test-concurrency=1 'test/**/*.test.js'`.

  Generér `backend/package-lock.json` i en container. Opret `backend/Dockerfile` (`node:26-alpine`, `WORKDIR /app`, `COPY package*.json`, `npm ci`, `COPY . .`, `CMD ["npm","start"]`) og `backend/.dockerignore` (`node_modules`).
- [X] T004 [P] Opret frontend-skelettet:
  - `frontend/package.json`, `"type": "module"`. Dependencies: `react@^19`, `react-dom@^19`, `react-router@^8`, `@fontsource/dm-mono`, `@fontsource/inter-tight`. devDependencies: `vite@^8`, `@vitejs/plugin-react@^6`, `tailwindcss@^4`, `@tailwindcss/vite@^4`. Scripts: `dev` = `vite --host 0.0.0.0`, `build` = `vite build`.
  - `frontend/package-lock.json`, genereret i en container.
  - `frontend/vite.config.js` med plugins `react()` og `tailwindcss()`, port 5173 og `server.proxy['/api'] = { target: 'http://backend:3000', xfwd: true }`.
  - `frontend/index.html` med `lang="da"`, titlen "The Back Office" og `<div id="root">` samt `src/main.jsx`.
  - `frontend/Dockerfile` (`node:26-alpine`, `npm ci`, `CMD ["npm","run","dev"]`) og `frontend/.dockerignore`.
- [X] T005 [P] Opret `db/init/01-test-db.sql` med `CREATE DATABASE backoffice_test;`. Den køres automatisk af postgres-imaget første gang, volumen oprettes.
- [X] T006 Opret `docker-compose.yml` med fem services. Afhænger af T001–T005.
  - **db**: `postgres:18-alpine`.
    - `environment`: `POSTGRES_USER`, `POSTGRES_PASSWORD` og `POSTGRES_DB` fra `${…}`.
    - Healthcheck: `pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}`, interval 2s, retries 15.
    - Navngivet volume `pgdata` mountet på `/var/lib/postgresql`, **ikke** `/var/lib/postgresql/data` (gælder fra PostgreSQL 18).
    - `./db/init:/docker-entrypoint-initdb.d:ro`.
  - **backend**: build `./backend`, `command: npm run dev`, `env_file: .env`, port `3000:3000`, `depends_on: { db: { condition: service_healthy }, mailpit: { condition: service_started } }`. Mounts kun `./backend/src`, `./backend/migrations`, `./backend/test` og `./backend/openapi.yaml`, så imagets `node_modules` ikke skjules. `environment` (det eneste sted, de defineres):
    - `NODE_ENV: development`, `PORT: 3000`, `AUTH_DEV_LOGIN: "true"`, `TRUST_PROXY: 1`
    - `DATABASE_URL: postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}`
    - `TEST_DATABASE_URL: postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/backoffice_test`
    - `SMTP_HOST: mailpit`, `SMTP_PORT: 1025`, `MAIL_FROM: "The Back Office <no-reply@thebackoffice.local>"`
    - `FRONTEND_ORIGIN: http://localhost:5173`, `MAILPIT_API_URL: http://mailpit:8025`
  - **frontend**: build `./frontend`, port `5173:5173`. Mounts `./frontend/src`, `./frontend/public`, `./frontend/index.html` og `./frontend/vite.config.js`. `depends_on: backend`.
  - **mailpit**: `axllent/mailpit`, porte `1025:1025` og `8025:8025`.
  - **swagger**: `swaggerapi/swagger-ui`, `SWAGGER_JSON: /spec/openapi.yaml`, `./backend/openapi.yaml:/spec/openapi.yaml:ro` og port `8080:8080`.
- [X] T007 Opret `Makefile` som eneste indgang. Alle mål er `.PHONY`. Afhænger af T006.
  - `up`: `docker compose up -d --build --wait`
  - `down`: `docker compose down`
  - `reset`: `docker compose down -v`
  - `logs`: `docker compose logs -f`
  - `migrate`: `docker compose exec backend npm run migrate`
  - `test`: `docker compose exec backend npm test`
  - `lint`: `docker run --rm -v "$(CURDIR)":/app -w /app node:26-alpine sh -c "npm ci && npx eslint ."`
- [X] T008 [P] Opret root-`package.json` (private, `"type": "module"`, kun devDependencies `eslint@^10`, `@eslint/js`, `globals`, `eslint-plugin-react-hooks@^7`) og root-`package-lock.json` genereret i en container. Opret `eslint.config.js` med flad config:
  - `js.configs.recommended`
  - node-globals for `backend/**`
  - browser-globals og `languageOptions.parserOptions.ecmaFeatures.jsx` for `frontend/**`
  - `reactHooks.configs.flat.recommended` for `frontend/**`
  - ignorer `**/dist`, `**/node_modules` og `docs/design/**`

**Checkpoint**: `docker compose up -d db mailpit swagger` virker, og http://localhost:8080 viser API'et.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database, sessioner, rettigheder, fejlhåndtering og app-skal. Alle user stories bygger på det.

**⚠️ CRITICAL**: Ingen user story kan påbegyndes, før denne fase er færdig.

### Backend

- [X] T009 Skriv `backend/migrations/001_init.sql` præcis efter data-model.md, med tabellerne nedenfor. Ingen afledte kolonner (ingen `expires_at`, ingen `is_valid`).
  - `role (id smallint PK, key text UNIQUE NOT NULL, name text NOT NULL)`, seedet med `(1,'admin','Administrator')` og `(2,'employee','Medarbejder')`.
  - `app_user`:
    - `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
    - `kind text NOT NULL CHECK (kind IN ('employee','freelancer'))`
    - `email text NOT NULL UNIQUE CHECK (email = lower(email))`
    - `name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200)`
    - `is_active boolean NOT NULL DEFAULT true`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (id, kind)`
  - `employee (user_id bigint PRIMARY KEY, kind text NOT NULL DEFAULT 'employee' CHECK (kind = 'employee'), role_id smallint NOT NULL REFERENCES role(id))`, med `FOREIGN KEY (user_id, kind) REFERENCES app_user(id, kind) ON DELETE CASCADE`.
  - `freelancer (user_id bigint PRIMARY KEY, kind text NOT NULL DEFAULT 'freelancer' CHECK (kind = 'freelancer'), phone text NOT NULL CHECK (phone ~ '^\+?[0-9 ]{6,30}$'))`, med en tilsvarende composite FK.
  - `login_code`, med `CREATE INDEX ON login_code (freelancer_user_id, created_at DESC)`:
    - `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
    - `freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE`
    - `code_hash bytea NOT NULL`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `failed_attempts smallint NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0)`
    - `used_at timestamptz NULL`
  - `session`, med `CREATE INDEX ON session (user_id)`:
    - `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
    - `token_hash bytea NOT NULL UNIQUE`
    - `user_id bigint NOT NULL REFERENCES app_user(id) ON DELETE CASCADE`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `last_seen_at timestamptz NOT NULL DEFAULT now()`
  - `security_event_type (id smallint PRIMARY KEY, key text UNIQUE NOT NULL)`, seedet med `login_succeeded`, `login_failed`, `login_code_requested`, `logout`, `user_created`, `user_updated`, `role_changed`, `user_deactivated`, `user_reactivated` og `freelancer_deleted`.
  - `security_event`:
    - `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
    - `type_id smallint NOT NULL REFERENCES security_event_type(id)`
    - `occurred_at timestamptz NOT NULL DEFAULT now()`
    - `actor_user_id` og `subject_user_id bigint NULL REFERENCES app_user(id) ON DELETE SET NULL`
- [X] T010 [P] Opret `backend/src/db/pool.js` (poolen oprettes ved første brug med `getConfig().databaseUrl`). Øverst i filen: `pg.types.setTypeParser(20, Number)`, med en hvorfor-kommentar om at id'er er langt under 2^53. Filen eksporterer:
  - `getPool()`
  - `query(text, params)`
  - `withTransaction(fn)`: `fn(client)` i BEGIN/COMMIT, ROLLBACK ved fejl og `client.release()` i `finally`.
- [X] T011 Opret `backend/src/db/migrate.js`. Den opretter `schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`, kører hver ny `*.sql` i `backend/migrations/` i sorteret rækkefølge, hver i sin egen transaktion, og eksporterer `migrate()`. Køres filen direkte (`import.meta.url` sammenlignet med `process.argv[1]`), migrerer den og afslutter. Afhænger af T010.
- [X] T012 [P] Opret `backend/src/config/env.js` med `loadConfig(env = process.env)`, som returnerer et frosset objekt. Det er det **eneste** sted, `process.env` læses.
  - Kræver `DATABASE_URL`, `LOGIN_CODE_SECRET` (mindst 32 tegn), `FRONTEND_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `INITIAL_ADMIN_EMAIL` og `INITIAL_ADMIN_NAME`. Mangler en af dem, kastes en fejl, der navngiver den manglende nøgle men ikke værdien.
  - Felter:
    - `nodeEnv`
    - `port` (standard 3000)
    - `authDevLogin = AUTH_DEV_LOGIN === 'true'`
    - `trustProxy = Number(TRUST_PROXY ?? 0)`
    - `initialAdmin = { email: lowercase og trimmet, name }`
    - `mailpitApiUrl`, valgfri og kun til tests
  - **Kaster en fejl, hvis `NODE_ENV === 'production'` og `AUTH_DEV_LOGIN === 'true'`** (FR-008).
  - Eksportér også `getConfig()`, som kalder `loadConfig()` første gang og cacher resultatet. Moduler kalder `getConfig()` ved brug og ikke ved import, så tests kan sætte env først.

  Opret også `backend/src/config/auth.js` med konstanterne `CODE_TTL_MIN = 10`, `CODE_MAX_ATTEMPTS = 5`, `CODE_REQUESTS_PER_WINDOW = 3`, `CODE_REQUEST_WINDOW_MIN = 15`, `CODE_RETENTION_HOURS = 24`, `SESSION_IDLE_HOURS = 8`, `SESSION_TOUCH_SECONDS = 60`, `SESSION_COOKIE = 'bo_session'`, `AUTH_IP_WINDOW_MIN = 15` og `AUTH_IP_LIMIT = 20`.
- [X] T013 [P] Opret `backend/src/http/errors.js`:
  - `class HttpError(status, code, message)`.
  - `notFoundApi` er en JSON-404 for ukendte `/api`-stier.
  - `errorHandler` mapper `err.status`:
    - 400, 413 og 415 → `bad_request`
    - 401 → `unauthorized`
    - 403 → `forbidden`
    - 404 og 405 → `not_found`
    - 409 → `conflict`
    - 429 → `too_many_requests`
  - Validator- og body-parser-fejl får en generisk dansk besked ("Ugyldigt input"). En `HttpError` beholder sin besked.
  - Alt andet bliver 500 `internal` med beskeden "Der skete en fejl" og logges server-side med `console.error(err)`, uden request body.
- [X] T014 [P] Opret `backend/src/repositories/securityEvents.js` med `record(client, typeKey, { actorUserId = null, subjectUserId = null } = {})`. Den kører `INSERT INTO security_event (type_id, actor_user_id, subject_user_id) SELECT id, $2, $3 FROM security_event_type WHERE key = $1` og kaster en fejl, hvis `rowCount !== 1` (en ukendt nøgle må ikke tabe hændelser i stilhed).
- [X] T015 [P] Opret tre repository-filer.

  `backend/src/repositories/users.js`:
  - `findActiveByEmail(client, email, kind)`
  - `findMe(client, userId)`: id, kind, name, email, `role.key AS role` og `role.name AS "roleName"` via LEFT JOIN employee og role.
  - `setActive(client, userId, isActive)`

  `backend/src/repositories/sessions.js`:
  - `insert(client, tokenHash, userId)`
  - `findValid(client, tokenHash, idleHours)`: én query, der joiner `app_user` med `is_active` og `last_seen_at > now() - make_interval(hours => $2)`. Returnerer `sessionId`, `userId`, `kind`, `role` (role key, LEFT JOIN) og `lastSeenAt`.
  - `touch(client, sessionId)`
  - `deleteByToken(client, tokenHash)`
  - `deleteByUser(client, userId)`

  `backend/src/repositories/employees.js` (grundfunktioner, som T031 udvider):
  - `insert(client, { name, email, roleKey })`: `app_user` med kind `'employee'` og `employee` med `role_id = (SELECT id FROM role WHERE key = $)`. Returnerer id.
  - `findByEmail(client, email)`: returnerer `userId`, `kind` og `isActive`, uanset kind.
  - `hasActiveAdmin(client)`
  - `makeActiveAdmin(client, userId)`: sætter `is_active = true` og rollen admin.
- [X] T016 Opret `backend/src/http/session.js`. Afhænger af T010, T012 og T015.
  - `startSession(res, userId)`: token = `crypto.randomBytes(32)`. Gem `sha256(token)` via `sessions.insert`. Sæt cookien `SESSION_COOKIE` med base64url-token, `httpOnly`, `sameSite: 'strict'`, `secure: nodeEnv === 'production'` og `path: '/'`.
  - `requireAuth`: læser cookien med en lille parser af `req.headers.cookie`, kalder `sessions.findValid(…, SESSION_IDLE_HOURS)`, kører `touch` kun hvis `lastSeenAt` er ældre end `SESSION_TOUCH_SECONDS`, og sætter `req.user = { id, kind, role, sessionTokenHash }`. Ellers `HttpError(401, 'unauthorized', 'Du er ikke logget ind')`.
  - `endSession(req, res)`: `sessions.deleteByToken` og `res.clearCookie`.
- [X] T017 [P] Opret `backend/src/http/authorize.js` med `requireInternal` (`req.user.kind === 'employee'`, ellers 403 `forbidden` "Du har ikke adgang") og `requireAdmin` (`req.user.role === 'admin'`, ellers 403). Rettighedstabellen i spec.md er sandheden.
- [X] T018 Opret tre filer. Afhænger af T016.
  - `backend/src/users/me.route.js`: `GET /api/me` returnerer `users.findMe`.
  - `backend/src/auth/logout.service.js`: `logout(tokenHash, userId)` sletter sessionen og logger `logout` i én transaktion.
  - `backend/src/auth/logout.route.js`: `POST /api/auth/logout` kalder servicen, rydder cookien og svarer 204.
- [X] T019 Opret `backend/src/app.js` som `createApp(config, { authIpLimit = AUTH_IP_LIMIT } = {})`. Afhænger af T012–T018.
  1. `app.set('trust proxy', config.trustProxy)`
  2. `helmet()`
  3. `cors({ origin: config.frontendOrigin, credentials: true })`
  4. `express.json({ limit: '10kb' })`
  5. `rateLimit({ windowMs: AUTH_IP_WINDOW_MIN*60_000, limit: authIpLimit, standardHeaders: 'draft-8', legacyHeaders: false, handler: → 429 i Error-form })` på `/api/auth`, med kommentaren `// ponytail: in-memory store, skift til delt store ved flere instanser`
  6. `requireAuth` på `['/api/me', '/api/auth/logout', '/api/employees', '/api/freelancers']`
  7. `OpenApiValidator.middleware({ apiSpec: <absolut sti til backend/openapi.yaml>, validateRequests: true, validateResponses: false, validateSecurity: false })`
  8. `GET /api/health` (`SELECT 1` via pool, ellers 503)
  9. Routes. Dev-login mountes kun hvis `config.authDevLogin`.
  10. `notFoundApi`
  11. `errorHandler`
- [X] T020 Opret `backend/src/bootstrap/initialAdmin.js` og `backend/src/server.js`. Afhænger af T011, T015 og T019.

  `ensureInitialAdmin(config)` kører i `withTransaction`. Findes der allerede en aktiv administrator (`employees.hasActiveAdmin`), gøres intet. Ellers sker et af tre:
  - `findByEmail` finder intet: `insert` med rollen admin.
  - Mailen er en medarbejder: `makeActiveAdmin`.
  - Mailen er en freelancer: kast fejlen "INITIAL_ADMIN_EMAIL tilhører en freelancer".

  Funktionen kan køres flere gange uden at ændre noget.

  `server.js` kører `getConfig()` → `migrate()` → `ensureInitialAdmin()` → `createApp(config).listen(config.port)`. Ved fejl i opstarten logges beskeden, og processen afslutter med `process.exit(1)`.
- [X] T021 Opret `backend/test/env.js` og `backend/test/helpers.js`. Afhænger af T019 og T020.

  `env.js`:
  - Sætter `process.env.DATABASE_URL = process.env.TEST_DATABASE_URL`.
  - Kaster en fejl, hvis den mangler, eller hvis databasenavnet ikke ender på `_test`.
  - Sætter `AUTH_DEV_LOGIN = 'true'`.

  `helpers.js`:
  - `startTestApp()`: `migrate()`, derefter `createApp(getConfig(), { authIpLimit: 10_000 })` på port 0. Returnerer `{ baseUrl, close }`.
  - `resetDb()`: kontrollerer `current_database()` ender på `_test` og kører `TRUNCATE app_user, session, login_code, security_event RESTART IDENTITY CASCADE`. Opslagstabellerne bevares.
  - `createEmployee({ role = 'employee', active = true })` og `createFreelancer({ active = true })`: direkte via repositories eller SQL, med unikke mails.
  - `sessionFor(userId)`: opretter en session direkte via `sessions.insert` og returnerer en cookie-header, så testene ikke afhænger af login-routes fra andre historier.
  - `clearMail()` og `latestMail()`: via `MAILPIT_API_URL`, `DELETE /api/v1/messages` og `GET /api/v1/message/latest`.
  - `api(baseUrl, cookie)`: en lille fetch-hjælper, der returnerer `{ status, body, headers }`.

### Frontend

- [X] T022 [P] Opret `frontend/src/index.css`:
  - `@import "tailwindcss";` og et `@theme` med farverne fra mockuppen: `--color-paper: #fffdf7`, `--color-ink: #000`, `--color-muted: #6b6a66`, `--color-soft: #ece9df`, `--color-canvas: #f2efe5`, `--color-mint: #c7fdc1` (logoets mint) og `--color-alert: #ff4f2b`.
  - Kommentar på alert: "kun til ting der kræver handling".
  - `--font-display: "Inter Tight", "Helvetica Neue", Arial, sans-serif` og `--font-mono: "DM Mono", ui-monospace, monospace`.
  - `@layer base`: body bruger `font-mono`, 13px, `uppercase`, `tabular-nums` og `bg-paper text-ink`, ligesom mockuppen. Inputfelter er ikke uppercase.

  Det er det **eneste** sted, der må være farveværdier.
- [X] T023 [P] Opret `frontend/src/api.js` med `api(path, { method = 'GET', body } = {})`:
  - Bruger fetch med `credentials: 'same-origin'` og JSON-headers.
  - Svarer serveren 204, returneres `null`.
  - Ved fejl kastes `ApiError { status, code, message }` med serverens danske `message`.
  - Ved 401 sendes brugeren til `/login`, **undtagen** for `/api/me` og `/api/auth/*`, hvor siden selv viser fejlen.
- [X] T024 [P] Opret komponenterne `Logo.jsx`, `Button.jsx`, `Field.jsx`, `Tabs.jsx`, `EmptyState.jsx` og `ErrorText.jsx` i `frontend/src/components/`. Logoet kopieres som asset fra `docs/design/mockup/logo.svg` til `frontend/public/logo.svg`. Mockuppens kode må ikke kopieres, og der må kun bruges theme-tokens (ingen hex-værdier). Formularfelter skal have `<label>`, så de er tilgængelige.
- [X] T025 Opret de sidste frontend-filer. Afhænger af T022–T024.
  - `frontend/src/auth/useMe.js`: henter `/api/me` og returnerer `{ me, loading, reload }`.
  - `frontend/src/main.jsx`: fontimport (`@fontsource/dm-mono/400.css`, `/500.css` og `@fontsource/inter-tight/500.css`, `/600.css`, `/700.css`, `/800.css`), `./index.css` og en router fra `react-router` med `createBrowserRouter` og `RouterProvider` fra `react-router/dom`. Ruter: `/login`, `/` (interne), `/freelancere` (interne), `/medarbejdere` (kun administrator) og `/mine-shows` (freelancer).
  - `frontend/src/auth/RequireUser.jsx`: guard med `{ kind, role }`, der sender brugeren til `/login` eller til sin egen forside (`/` eller `/mine-shows`).
  - `frontend/src/components/Layout.jsx`:
    - Sidebar med logo og menu efter rolle: Overblik, Freelancere, og Medarbejdere kun for admin.
    - Boksen "Logget ind som" med navn og `me.roleName`.
    - "Log ud"-knap (`POST /api/auth/logout` → `/login`).

**Checkpoint**: `make up` starter alt, `GET /api/health` giver 200, der findes en administrator, og `make lint` er grøn.

---

## Phase 3: User Story 1 - Medarbejder logger ind og ser dashboardet (Priority: P1) 🎯 MVP

**Goal**: Den første administrator kan logge ind lokalt, se dashboardet og logge ud.

**Independent Test**: Quickstart-scenarie 1, 2 og 8.

### Tests for User Story 1

- [X] T026 [P] [US1] Skriv `backend/test/devLogin.test.js`. Den skal dække:
  - Dev-login med ukendt mail giver 401 med en neutral besked, og ingen bruger oprettes.
  - En deaktiveret medarbejder får 401.
  - En freelancers mail giver 401.
  - En aktiv medarbejder får 204 og `Set-Cookie` med `HttpOnly` og `SameSite=Strict`.
  - `GET /api/me` returnerer `kind: 'employee'`, `role` og `roleName`, og `id` er et tal.
  - Efter `POST /api/auth/logout` giver `GET /api/me` 401.
  - Anonym `GET /api/me` giver 401, ikke 400.
  - `loadConfig({ …gyldig env, NODE_ENV: 'production', AUTH_DEV_LOGIN: 'true' })` kaster en fejl.
  - Når appen er lavet med `authDevLogin: false`, giver `POST /api/auth/dev-login` 404 i Error-form.
  - `ensureInitialAdmin()` kørt to gange giver præcis én aktiv administrator.
  - `ensureInitialAdmin()` aktiverer og forfremmer en eksisterende medarbejder med samme mail.

### Implementation for User Story 1

- [X] T027 [US1] Opret `backend/src/auth/employee/devLogin.service.js` med `devLogin(email)`. Den kører i én transaktion:
  - Normaliserer mailen med `trim().toLowerCase()`.
  - Kalder `users.findActiveByEmail(email, 'employee')`.
  - Findes medarbejderen: logger `login_succeeded` (subject = id) og returnerer `userId`.
  - Ellers: logger `login_failed` uden subject og kaster `HttpError(401, 'unauthorized', 'Du har ikke adgang. Kontakt en administrator.')`.

  Opret også `backend/src/auth/employee/devLogin.route.js`. `POST /api/auth/dev-login` kalder servicen, derefter `startSession(res, userId)`, og svarer 204. Mount den i `app.js` bag `config.authDevLogin`.
- [X] T028 [US1] Opret `frontend/src/pages/LoginPage.jsx` (medarbejder-fanen):
  - Fanerne "Medarbejder" og "Freelancer". Freelancer-fanen viser "Kommer snart", indtil T045 er lavet.
  - Overskriften "Godmorgen.", plus teksten "Brug den samme konto som til Outlook og Teams."
  - Knappen "Log ind med Microsoft" er altid synlig. Lokalt (`import.meta.env.DEV`) er den aktiv, og et klik åbner en popup (native `<dialog>` i `pages/DevLoginDialog.jsx`) med et mailfelt, som sender `POST /api/auth/dev-login`, kalder `reload()` på `useMe` og går til `/`. I et produktionsbuild er knappen deaktiveret med "Kommer snart", indtil Entra ID er sat op. Backend er den reelle spærre, og flaget styrer kun UI.
  - Serverens fejlbesked vises med `ErrorText`.
- [X] T029 [P] [US1] Opret `frontend/src/pages/OverviewPage.jsx` inde i `Layout`, med `EmptyState`-teksten "Her kommer shows, tourplaner og opgaver. Det bygges i de næste features." Den må ikke vise opdigtede data.

**Checkpoint**: US1 virker fra ende til anden. Det er MVP'en.

---

## Phase 4: User Story 2 - Administrator håndterer medarbejdere og roller (Priority: P2)

**Goal**: En administrator registrerer medarbejdere, ændrer roller og deaktiverer dem. Der kan aldrig være 0 aktive administratorer.

**Independent Test**: Quickstart-scenarie 3 og 4.

### Tests for User Story 2

- [X] T030 [P] [US2] Skriv `backend/test/employees.test.js`, med sessioner fra `sessionFor`. Den skal dække:
  - Administratoren opretter en medarbejder og får 201 med `roleName`.
  - Samme mail med andre store og små bogstaver giver 409.
  - En mail, der tilhører en freelancer, giver 409.
  - En rolleændring gælder fra næste forespørgsel: den forfremmede kan derefter `GET /api/employees`.
  - Deaktivering gør, at den deaktiveredes eksisterende cookie giver 401 med det samme.
  - Den eneste aktive administrator kan ikke ændre sin egen rolle eller deaktivere sig selv (409). Med to aktive administratorer er det tilladt.
  - En almindelig medarbejder får 403 på `POST /api/employees`.
  - En ukendt property i body giver 400.
  - Et ukendt id giver 404.

### Implementation for User Story 2

- [X] T031 [US2] Udvid `backend/src/repositories/employees.js`:
  - `list(client)`: join `app_user` og `role`, sorteret efter navn. Returnerer `id`, `name`, `email`, `role`, `roleName`, `isActive` og `createdAt`.
  - `findById(client, id)`: samme felter.
  - `update(client, id, { name, roleKey })`
  - `lockActiveAdmins(client)`: `SELECT e.user_id FROM employee e JOIN app_user u ON u.id = e.user_id JOIN role r ON r.id = e.role_id WHERE r.key = 'admin' AND u.is_active FOR UPDATE OF u`.
- [X] T032 [US2] Opret `backend/src/users/employees.service.js`. Alt sker i `withTransaction`:
  - Mailen normaliseres (`trim().toLowerCase()`).
  - Postgres-fejl `23505` bliver til `HttpError(409, 'conflict', 'Mailen er allerede i brug')`.
  - Ved degradering eller deaktivering af en aktiv administrator: `lockActiveAdmins`. Bliver resultatet 0, afvises det med 409 "Der skal være mindst én aktiv administrator".
  - Ved deaktivering: `users.setActive(false)` og `sessions.deleteByUser`.
  - Sikkerhedshændelser: `user_created`, `user_updated`, `role_changed`, `user_deactivated` og `user_reactivated`, med `actorUserId` fra `req.user.id`.
  - Et ukendt id giver 404 "Medarbejderen findes ikke".
- [X] T033 [US2] Opret `backend/src/users/employees.route.js` med `GET`, `POST /api/employees` og `PATCH /api/employees/:id`, alle med `requireAdmin` (`requireAuth` er allerede mountet i app.js). `id` parses med `Number(req.params.id)`. Mount den i `backend/src/app.js`.
- [X] T034 [P] [US2] Opret `frontend/src/pages/EmployeesPage.jsx` inde i `Layout`:
  - Tabel med Navn, Mail, Rolle (`roleName`) og Status.
  - Formularen "Ny medarbejder" med navn, mail og rolle-select. Rolle-select bruger værdierne `admin` og `employee`, og etiketterne tages fra listen af eksisterende `roleName`. Rollerne hentes ikke separat.
  - Ret rolle inline.
  - Knapperne "Deaktivér" og "Genaktivér".
  - Serverens fejlbesked vises.

  Rød (`alert`) bruges kun til fejl, der kræver handling.

**Checkpoint**: US1 og US2 virker hver for sig.

---

## Phase 5: User Story 3 - Medarbejder håndterer freelancere (Priority: P3)

**Goal**: Interne registrerer, retter og deaktiverer freelancere. Kun administratorer kan slette permanent (GDPR).

**Note**: Den selvstændige oprettelse (`POST /api/freelancers`) blev senere erstattet af oprettelse under et setup i T058 (FR-020).

**Independent Test**: Quickstart-scenarie 5, første del, og scenarie 7.

### Tests for User Story 3

- [X] T035 [P] [US3] Skriv `backend/test/freelancers.test.js`, med sessioner fra `sessionFor`. Den skal dække:
  - En medarbejder opretter en freelancer og får 201.
  - En mail, der tilhører en medarbejder, giver 409.
  - En ugyldig telefon giver 400.
  - PATCH af telefon og navn giver 200.
  - Deaktivering sletter freelancerens sessioner: en freelancer-cookie fra `sessionFor` giver 401 bagefter.
  - En medarbejder får 403 på DELETE.
  - En administrator får 204 på DELETE. Bagefter er `app_user`-rækken væk, og `security_event`-rækker, der pegede på freelanceren, har `subject_user_id IS NULL`.
  - En freelancer-session får 403 på `GET /api/freelancers`.

### Implementation for User Story 3

- [X] T036 [US3] Opret `backend/src/repositories/freelancers.js` med:
  - `list`
  - `insert`: `app_user` med kind `'freelancer'` og `freelancer` med phone.
  - `update(client, id, { name, email, phone })`
  - `findById`, som returnerer `id`, `name`, `email`, `phone`, `isActive` og `createdAt`.
  - `remove(client, id)`: `DELETE FROM app_user WHERE id = $1 AND kind = 'freelancer'`.
- [X] T037 [US3] Opret `backend/src/users/freelancers.service.js`:
  - Mailen normaliseres, og `23505` bliver til 409.
  - Deaktivering sletter sessioner.
  - Sletning sker i én transaktion: først `freelancer_deleted` med subject, derefter DELETE. Subject bliver NULL via `SET NULL`.
  - Hændelserne `user_created`, `user_updated`, `user_deactivated` og `user_reactivated` logges.
  - Et ukendt id giver 404 "Freelanceren findes ikke".
- [X] T038 [US3] Opret `backend/src/users/freelancers.route.js` og mount den i `app.js`:
  - `GET`, `POST /api/freelancers` og `PATCH /api/freelancers/:id` med `requireInternal`.
  - `DELETE /api/freelancers/:id` med `requireAdmin`.
- [X] T039 [P] [US3] Opret `frontend/src/pages/FreelancersPage.jsx` inde i `Layout`:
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

- [X] T040 [P] [US4] Skriv `backend/test/freelancerLogin.test.js`. Kodeanmodning er asynkron, så brug en hjælper, der venter på mail (poll Mailpit i op til 3 sekunder) eller på en `login_code`-række. Den skal dække:
  - En kodeanmodning giver 202, og Mailpit modtager en mail med 6 cifre og teksten om 10 minutter.
  - Verificering giver 204 og cookie, og `/api/me` returnerer `kind: 'freelancer'`.
  - Samme kode igen giver 401.
  - 5 forkerte koder giver bagefter 401 også for den rigtige kode.
  - 5 parallelle forkerte forsøg (`Promise.all`) giver `failed_attempts` på højst 5, og den rigtige kode afvises bagefter.
  - En ny kode ugyldiggør den gamle.
  - Den 4. anmodning inden for 15 minutter giver 202, men ingen ny `login_code`-række.
  - En ukendt mail, en deaktiveret freelancer og en medarbejders mail giver alle 202 uden kode.
  - Verificering med ukendt mail giver 401.
  - En kode ældre end 10 minutter giver 401. Sæt `created_at` tilbage via SQL.
  - En freelancer, der deaktiveres efter kodeanmodning, får 401 ved verificering.
  - En freelancer får 403 på `GET /api/freelancers` og `GET /api/employees`.
  - `security_event` indeholder `login_code_requested` og `login_succeeded`, men aldrig koden.

### Implementation for User Story 4

- [X] T041 [P] [US4] Opret `backend/src/repositories/loginCodes.js` med:
  - `insert(client, freelancerId, codeHash)`
  - `latestForUpdate(client, freelancerId)`: `ORDER BY created_at DESC LIMIT 1 FOR UPDATE`
  - `countSince(client, freelancerId, minutes)`
  - `incrementFailed(client, id)`
  - `markUsed(client, id)`
  - `deleteOlderThan(client, freelancerId, hours)`
- [X] T042 [P] [US4] Opret `backend/src/mail/sendMail.js`. Det er det eneste afsendermodul: én nodemailer-transport fra `config.smtpHost`/`smtpPort` (uden auth lokalt) og `sendMail({ to, subject, text })`.

  Opret også `backend/src/mail/loginCodeMail.js` med `loginCodeMail(code)`, som returnerer `{ subject: 'Din login-kode', text }`. Teksten bruger `CODE_TTL_MIN`: "Din kode til The Back Office er 123456. Den virker i 10 minutter." Koden må aldrig logges.
- [X] T043 [US4] Opret `backend/src/auth/freelancer/code.service.js`.

  `requestCode(email)` normaliserer mailen og kører i én transaktion:
  - Kun aktive freelancere (`findActiveByEmail(…, 'freelancer')`) går videre. Ellers logges `login_code_requested` uden subject.
  - Er `countSince(CODE_REQUEST_WINDOW_MIN) ≥ CODE_REQUESTS_PER_WINDOW`, sendes ingen kode.
  - Ellers:
    - `deleteOlderThan(CODE_RETENTION_HOURS)`
    - ny kode med `crypto.randomInt(0, 1_000_000)`, nulfyldt til 6 cifre
    - gem `HMAC-SHA256(code, LOGIN_CODE_SECRET)`
    - log `login_code_requested` med subject
    - **efter COMMIT**: `sendMail(loginCodeMail(code))`

  `verifyCode(email, code)` kører i én transaktion:
  - Slår op med `findActiveByEmail(…, 'freelancer')`. Er den ukendt eller inaktiv, logges `login_failed` og kastes 401 "Koden er forkert eller udløbet".
  - Henter `latestForUpdate`. Gyldig betyder `used_at IS NULL`, `failed_attempts < CODE_MAX_ATTEMPTS` og alder under `CODE_TTL_MIN`.
  - Sammenligning med `crypto.timingSafeEqual`.
  - Forkert kode: `incrementFailed`, `login_failed` og 401 med samme besked.
  - Rigtig kode: `markUsed`, `login_succeeded` og returnerer `userId`.

  Servicen sætter **aldrig** cookies.
- [X] T044 [US4] Opret `backend/src/auth/freelancer/code.route.js` og mount den i `app.js`:
  - `POST /api/auth/freelancer/code` svarer `res.status(202).end()` **først** og kalder derefter `requestCode(email).catch(err => console.error('login code request failed', err.message))`, uden at logge koden eller mailen.
  - `POST /api/auth/freelancer/verify` kalder `verifyCode`, derefter `startSession(res, userId)`, og svarer 204.
- [X] T045 [US4] Udvid `frontend/src/pages/LoginPage.jsx` med freelancer-fanen:
  - Trin 1: feltet "Din e-mail" og knappen "Send kode", med teksten "Ingen kode at huske. Vi sender en engangskode til din mail."
  - Trin 2: feltet "Kode" (`inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}`), knappen "Log ind", linket "Send ny kode" og noten "[•] Se i mailen, hvor længe koden virker". Varigheden står kun i mailen, som bruger `CODE_TTL_MIN`, så den ikke defineres to steder.
  - Ved success: `reload()` og videre til `/mine-shows`.
  - Fejl vises på siden, og trin 2 bevares ved forkert kode.
  - Hjælpelinjen: "Ikke på listen? Kontakt din produktionsleder".
- [X] T046 [P] [US4] Opret `frontend/src/pages/MyShowsPage.jsx`. Den viser freelancerens navn, "Log ud" og `EmptyState` med teksten "Du har ingen shows endnu. Når du bliver booket, kan du se dem her."

**Checkpoint**: Alle fire historier virker hver for sig.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T047 Skriv `backend/test/permissions.test.js` (SC-005). Lav én tabel over alle beskyttede operationer i `backend/openapi.yaml` × {anonym, freelancer, medarbejder, administrator}, med forventet status (401, 403 eller tilladt) efter tabellen "Rettigheder" i spec.md. Gennemløb den i en løkke. Brug gyldige bodies og unikke mails per kørsel, så kun auth og rettigheder bestemmer resultatet.
- [X] T048 [P] Opret `.github/workflows/ci.yml`. Det er ét workflow:
  - Kører på `push: { branches: [main] }` og `pull_request`.
  - `paths-ignore: ['docs/**', 'specs/**', '**/*.md']`.
  - `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`.
  - Ét job på `ubuntu-latest`:
    1. Skriv `.env` med CI-værdier (`POSTGRES_USER=ci`, `POSTGRES_PASSWORD=ci`, `POSTGRES_DB=backoffice`, `LOGIN_CODE_SECRET` på 64 tegn, `INITIAL_ADMIN_EMAIL=admin@ci.local`, `INITIAL_ADMIN_NAME=CI Admin`).
    2. `make up`
    3. `make lint`
    4. `make test`
    5. `make down` (`if: always()`)

  Kommandoerne er dermed defineret ét sted.
- [X] T049 Tilføj måling til `specs/001-back-office-foundation/quickstart.md`: tag tid på SC-001 (ny klon til login-side), SC-002 (login til dashboard), SC-003 (freelancer til overblik) og SC-004 (registrering). Tilføj et punkt "3NF-gennemgang" (SC-008), der tjekker hver tabel i `001_init.sql` for afledte eller gentagne værdier og noterer resultatet.
- [X] T050 [P] Skriv `README.md` (hvad projektet er, `cp .env.example .env`, udfyld nøglerne og `make up`). Skriv også `CLAUDE.md` på højst 10 linjer med henvisninger til constitution, `specs/` og quickstart. Intet andet.
- [X] T051 Kør alle scenarier i quickstart manuelt efter `make reset && make up`, inklusive tidsmålinger og 3NF-gennemgang. Kør derefter et oprydningstjek **i `backend/src` og `frontend/src`**:
  - Ingen fil over ca. 200 linjer uden begrundelse.
  - Ingen hex-farver uden for `frontend/src/index.css`.
  - Ingen `fonts.googleapis`.
  - Ingen SQL uden for `repositories/` (undtagen health og migrate).
  - Ingen logning af request bodies eller koder.
  - `make lint` og `make test` er grønne.

  Ret fejl ved rodårsagen, og ret quickstart, hvis den afviger fra virkeligheden.

---

## Phase 8: User Story 3 (udvidet) - Artister, setups og freelancere (Priority: P3)

**Goal**: Freelancere oprettes under setups. Artister har setups, og freelancere er knyttet til setups mange-til-mange med en relation. Se spec US3, FR-020 og FR-029–FR-032, data-model.md og `backend/openapi.yaml` (`/artists`, `/setups`).

**Independent Test**: Opret "Ella August - Band" og "Ella August - Duo", tilføj samme mail til begge, og bekræft, at der kun findes én freelancer med to setups. Fjern personen fra ét setup.

- [X] T052 Skriv `backend/migrations/002_artists.sql` præcis efter data-model.md:
  - `artist (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 200), created_at timestamptz NOT NULL DEFAULT now())`
  - `setup`:
    - `id bigint identity PK`
    - `artist_id bigint NOT NULL REFERENCES artist(id) ON DELETE RESTRICT`
    - `name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200)`
    - `systemone_name text NOT NULL UNIQUE CHECK (char_length(systemone_name) BETWEEN 1 AND 300)`
    - `created_at`
    - `UNIQUE (artist_id, name)`
  - `setup_member (setup_id bigint NOT NULL REFERENCES setup(id) ON DELETE CASCADE, freelancer_user_id bigint NOT NULL REFERENCES freelancer(user_id) ON DELETE CASCADE, relation text NOT NULL CHECK (char_length(relation) BETWEEN 1 AND 100), PRIMARY KEY (setup_id, freelancer_user_id))` med indeks på `freelancer_user_id`.
  - `INSERT INTO security_event_type (id, key)` med det næste ledige id for `artists_imported`.

  Opdatér `resetDb()` i `backend/test/helpers.js`, så den også tømmer `artist`, `setup` og `setup_member`.
- [X] T053 [P] [US3] Opret `backend/src/artists/systemoneName.js` med `parseSystemoneName(raw)`:
  - Trimmer og deler ved den **sidste** `' - '`.
  - Trimmer begge dele og returnerer `{ systemoneName, artistName, setupName }`.
  - Kaster `HttpError(400, 'bad_request', 'Navnet skal have formen "Artist - Setup"')`, hvis skilletegnet mangler eller en del er tom.

  Ren funktion uden database. Den bruges af både manuel oprettelse og import, så reglen findes ét sted.
- [X] T054 [US3] Skriv `backend/test/artists.test.js` (tests først). Den skal dække:
  - `parseSystemoneName`: "Ella August - Band", "Jens - Hansen - Band" og afvisning af "Ella August" og " - Band".
  - `POST /api/setups` opretter både artist og setup, og samme navn igen giver 409.
  - `POST /api/setups/:id/members`:
    - En ny mail giver en ny freelancer med 201.
    - En eksisterende freelancer-mail i et andet setup genbruges, så der findes én freelancer med to tilknytninger.
    - En medarbejdermail giver 409.
    - Samme person i samme setup igen giver 409.
  - PATCH relation giver 200.
  - DELETE af en tilknytning giver 204, og freelanceren findes stadig.
  - `GET /api/artists` og `GET /api/artists/:id` returnerer den forventede form.
  - `GET /api/freelancers` indeholder `setups`.
  - Admin-DELETE af en freelancer fjerner dens tilknytninger.
  - En freelancer-session får 403 på alle artist- og setup-endpoints.
  - `POST /api/freelancers` giver 404 eller 405, fordi den ikke findes længere.
- [X] T055 [US3] Opret repositories:
  - `backend/src/repositories/artists.js`:
    - `findOrCreateByName`
    - `list` (med setups og `memberCount`)
    - `findDetail(id)` (setups med members: freelancerId, name, email, phone, relation og isActive)
  - `backend/src/repositories/setups.js`:
    - `insert`, `findById`, `findBySystemoneName`
    - `addMember`, `updateRelation`, `removeMember`
    - `membersOf(setupIds)`

  Udvid `backend/src/repositories/freelancers.js`: `list` returnerer `setups: [{ setupId, artistId, systemoneName, relation }]` via `json_agg`. `insert` genbruges af tilføjelse til setup.
- [X] T056 [US3] Opret `backend/src/artists/setups.service.js`:
  - `createSetup(systemoneName, actor)`: bruger `parseSystemoneName`, finder eller opretter artisten og opretter setuppet i én transaktion. Postgres `23505` bliver 409 "Setuppet findes allerede".
  - `addMember(setupId, { name, email, phone, relation }, actor)`:
    - Mailen normaliseres. Findes den som freelancer, genbruges den, og navn og telefon ændres ikke.
    - Findes den ikke, oprettes en freelancer (`user_created`).
    - En medarbejdermail giver 409 "Mailen tilhører en medarbejder".
    - En eksisterende tilknytning giver 409.
  - `updateRelation` og `removeMember`: 404, hvis tilknytningen ikke findes.

  Opret også `backend/src/artists/artists.service.js` (list og detail, 404 hvis artisten ikke findes).
- [X] T057 [US3] Opret routes og mount dem i `backend/src/app.js`:
  - `backend/src/artists/artists.route.js`: `GET /api/artists` og `GET /api/artists/:id`.
  - `backend/src/artists/setups.route.js`: `POST /api/setups`, `POST /api/setups/:id/members` og `PATCH`/`DELETE /api/setups/:id/members/:freelancerId`.
  - Alle routes bruger `requireInternal`. Tilføj `/api/artists` og `/api/setups` til listen over stier med `requireAuth` før validatoren.
- [X] T058 [US3] Fjern standalone-oprettelsen af freelancere: `POST /api/freelancers` fjernes fra route og service, og `create` fjernes fra `freelancers.service.js`, hvis intet andet bruger den. `addMember` bruger repository-funktionen direkte. Opdatér `backend/test/freelancers.test.js` og `backend/test/permissions.test.js`, så de opretter freelancere via `createFreelancer()` og ikke via POST, og så matrixen dækker de nye endpoints.
- [X] T059 [P] [US3] Opret `frontend/src/pages/ArtistsPage.jsx` (`/artister`):
  - Liste over artister med deres setups (SystemOne-navn og antal personer), hvor hver artist linker til `/artister/:id`.
  - Formularen "Nyt setup" med ét felt "Navn fra SystemOne" (placeholder "Ella August - Band").
  - Knappen "Importér udtræk" til `/artister/import`.
- [X] T060 [P] [US3] Opret `frontend/src/pages/ArtistPage.jsx` (`/artister/:id`):
  - Ét afsnit per setup med SystemOne-navn som overskrift og en tabel med Navn, Mail, Telefon, Relation og Status.
  - Relationen kan rettes inline.
  - "Fjern fra setup" (ghost-knap, ikke rød).
  - Formularen "Tilføj person" med navn, mail, telefon og relation. Fejl fra serveren vises.
- [X] T061 [US3] Opdatér `frontend/src/pages/FreelancersPage.jsx`:
  - Formularen "Ny freelancer" fjernes. Tilføj en kort tekst: "Freelancere oprettes under et setup på Artister."
  - Tilføj kolonnen "Setups" med SystemOne-navne, der linker til artisten.
  - Ret, deaktivér og slet (administrator) bevares.

  Tilføj `/artister`, `/artister/:id` og `/artister/import` i `frontend/src/main.jsx`, og menupunktet "Artister" i `Layout.jsx` (numrene bliver /01 Overblik, /02 Artister, /03 Freelancere, /04 Medarbejdere).

**Checkpoint**: Artister, setups og tilknytninger virker manuelt.

---

## Phase 9: User Story 5 - Import af artistudtræk (Priority: P5)

**Goal**: Upload af .xlsx/.csv → forhåndsvisning → godkendelse. Se spec US5, FR-033–FR-038 og research.md §14–16.

**Independent Test**: Quickstart-scenariet for import med eksempelfilerne i `backend/test/fixtures/`.

- [X] T062 [P] [US5] Opret syntetiske testfiler i `backend/test/fixtures/`. De må ikke indeholde rigtige persondata, og der bruges kun `@example.com`-mails.
  - `artists.csv` (UTF-8 med `;` og BOM): samme struktur som brugerens eksempel, med artisten "Testartist" og setups "Band", "Duo" og "Solo". Én person står i flere setups, og telefonnumre har 8 cifre.
  - `artists.xlsx` med samme indhold. Generér den én gang med `read-excel-file`s søsterpakke `write-excel-file` i en midlertidig container. Den må **ikke** blive en dependency i repoet; kun den genererede fil committes.
  - `artists-invalid.csv` med en manglende mail, en ugyldig telefon, en Artist uden " - " og samme mail med to forskellige navne.
- [X] T063 [US5] Skriv `backend/test/artistImport.test.js` (tests først). Den skal dække:
  - Preview af `.csv` og `.xlsx` giver samme plan, og databasen er uændret.
  - Apply med token opretter alt. Samme fil igen giver en plan med 0 ændringer.
  - En fil uden én person giver netop én `removedMember`, og artister uden for filen røres ikke.
  - En ugyldig fil giver `errors` med rækkenumre, og apply giver 400.
  - Data ændret mellem preview og apply giver 409.
  - Forkert filtype (fx PNG-bytes som `text/csv`) giver 400.
  - En CSV, der ikke er UTF-8, giver 400 med "CSV UTF-8".
  - Ukendt `Content-Type` giver 415.
  - Over 2 MB giver 413. Tom body giver 400. Manglende kolonne giver 400.
  - En medarbejdermail i filen giver en fejlrække.
  - En deaktiveret freelancer forbliver deaktiveret.
  - `artists_imported` logges med actor.
  - En freelancer-session giver 403.
- [X] T064 [US5] Tilføj `read-excel-file@^9.3` til `backend/package.json` og opdatér lockfilen i en container. Opret `backend/src/artists/import/readTable.js` med `readTable(buffer)`, som returnerer `string[][]`:
  - En ZIP-signatur betyder `readSheet` fra `read-excel-file/node`.
  - Ellers kører den egne CSV-parser med `TextDecoder('utf-8', { fatal: true })`, BOM, `;`/`,` og anførselstegn.
  - Celler normaliseres med `String(c ?? '').trim()`, og tomme rækker fjernes.
  - Tom buffer, over 5000 rækker, ugyldig UTF-8 eller ulæselig .xlsx giver `HttpError(400, …)` med en dansk besked.
- [X] T065 [US5] Opret `backend/src/artists/import/parseRows.js` med `parseRows(table)`, som returnerer `{ rows, errors }`:
  - Overskriften matches uden hensyn til store og små bogstaver og rækkefølge. Mangler en kolonne, giver det `HttpError(400)`.
  - Hver række valideres: `parseSystemoneName`, normaliseret og gyldig mail, telefon efter samme regex som `openapi.yaml` (`^\+?[0-9 ]{6,30}$`), samt længden af navn og relation.
  - Samme mail med forskellige navne eller telefoner i filen giver fejl på alle de rækker.
  - Samme (setup, mail) med forskellig relation giver en fejl. Identiske dubletter fjernes.
  - Rækkenumre tæller overskriften som 1.
- [X] T066 [US5] Opret `backend/src/artists/import/planImport.js` med `planImport(client, rows)`, som returnerer en plan, der passer til `ImportPreview` (uden token):
  - Læser artister, setups, freelancere (via mails i filen), medarbejdermails og tilknytninger for setups i filen.
  - Beregner new/updated/added/changed/removed præcis efter FR-036. En medarbejdermail bliver en fejlrække.
  - Ændrer intet i databasen.
  - `tokenFor(plan)` er SHA-256 af kanonisk JSON med sorterede lister.
- [X] T067 [US5] Opret `backend/src/artists/import/applyImport.js` med `applyImport(buffer, token, actor)`. I én transaktion:
  1. Lås med `pg_advisory_xact_lock` på en fast nøgle, så to importer ikke kører samtidig.
  2. `readTable` → `parseRows` → `planImport`. Har planen fejl, giver det 400. Har den et andet token, giver det 409.
  3. Planen udføres via repositories: artister, setups, freelancere (`user_created`/`user_updated`) og tilknytninger.
  4. `artists_imported` logges med actor.

  Returnerer `ImportSummary`. Ingen mails sendes.
- [X] T068 [US5] Opret `backend/src/artists/import/import.route.js`. `POST /api/artist-imports/preview` returnerer plan og token, og `POST /api/artist-imports/apply` returnerer summary. Begge bruger `requireInternal`. I `backend/src/app.js` mountes `requireAuth` og `express.raw({ type: IMPORT_TYPES, limit: '2mb' })` på `/api/artist-imports` før validatoren. `IMPORT_TYPES` og `IMPORT_MAX_BYTES` defineres ét sted (`backend/src/artists/import/limits.js`). Fejlhandleren giver 413 beskeden "Filen er for stor (maks 2 MB)".
- [X] T069 [P] [US5] Opret `frontend/src/pages/ArtistImportPage.jsx` (`/artister/import`):
  - Filvælger (`accept=".xlsx,.csv"`). Ved upload sendes filen som body med `Content-Type` ud fra filendelsen, ikke `file.type`.
  - Forhåndsvisningen viser summary-tal og sektioner for de 7 ændringslister. Fjernede tilknytninger er tydeligt markeret, men ikke med rød.
  - Fejlrækker vises med `ErrorText` (rød, da de kræver handling).
  - "Godkend import" er deaktiveret ved fejl eller 0 ændringer. Den sender `apply?token=…` med samme fil og viser derefter resultatet og et link til Artister. Ved 409 vises "Data er ændret – upload igen".

  `api.js` udvides, så det kan sende en `Blob` med en given `Content-Type`.

**Checkpoint**: Hele importen virker fra fil til godkendt data.

---

## Phase 10: Polish for artister og import

- [X] T070 Udvid `backend/test/permissions.test.js` med alle nye endpoints (`/artists`, `/setups`, `/artist-imports`).
- [X] T071 Tilføj scenarier i `specs/001-back-office-foundation/quickstart.md`: opret setup og tilføj person (US3), importér `backend/test/fixtures/artists.xlsx` → forhåndsvisning → godkend → samme fil igen giver 0 ændringer (US5). Tilføj SC-009 til måletabellen.
- [X] T072 Kør `make test` og `make lint`, og tag skærmbilleder af `/artister`, `/artister/:id` og `/artister/import` med preview. Tjek, at farveværdier kun findes i `index.css`, og at ingen fil er over ca. 200 linjer.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: T001 kommer først, fordi swagger-mountet kræver `backend/openapi.yaml`. T002, T003, T004, T005 og T008 kan derefter køre parallelt. T006 kræver T001–T005. T007 kræver T006.
- **Phase 2 (Foundational)**:
  - Kræver Phase 1.
  - T009, T010, T012, T013, T014, T015, T017, T022, T023 og T024 kan køre parallelt.
  - T011 kræver T010. T016 kræver T010, T012 og T015. T018 kræver T016. T019 kræver T012–T018. T020 kræver T011, T015 og T019. T021 kræver T019 og T020. T025 kræver T022–T024.
- **Phase 3–6 (US1–US4)**:
  - Kræver alle Phase 2. Historierne er uafhængige, fordi test-hjælperne opretter brugere og sessioner direkte.
  - Delte filer er `backend/src/app.js` (én mount-linje per historie), `frontend/src/pages/LoginPage.jsx` (US1 opretter den, US4 udvider den), `backend/src/repositories/employees.js` (T015 opretter den, T031 udvider den) og `frontend/src/main.jsx` (ruterne findes fra T025, men siderne kobles på, når de findes). Sådanne ændringer sker sekventielt.
- **Phase 7**: Kræver de historier, der skal leveres.
- **Phase 8**: T052 først. T053 kan køre parallelt med T054. Derefter T055 → T056 → T057 → T058. Frontend (T059–T061) kan køre parallelt med backend.
- **Phase 9**: Kræver Phase 8. T062 og T063 først (tests). Derefter T064 → T065 → T066 → T067 → T068. Frontend T069 kan køre parallelt.
- **Phase 10**: Kræver Phase 8 og 9.

### Within Each User Story

- Tests skrives først og fejler. Derefter repository → service → route og mount, og til sidst frontend-siden.

### Parallel Opportunities (agenter)

```text
Phase 1:  T001 → agent A: T003 (backend-skelet)  agent B: T004 (frontend-skelet)  agent C: T002+T005+T008 → T006 → T007
Phase 2:  agent A: T009 → T010 → T011 (db)
          agent B: T012, T013, T014, T015 → T016 → T017, T018 → T019 → T020 → T021 (http-skal)
          agent C: T022, T023, T024 → T025 (frontend-skal)
US1–US4:  backend-agent per historie (tests → repo → service → route); frontend-agent: T028/T029, T034, T039, T045/T046
```

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 og Phase 2.
2. Phase 3 (US1). **STOP og validér** quickstart-scenarie 1, 2 og 8.

### Incremental Delivery

1. Fundament og US1 er MVP'en: man kan logge ind og se dashboardet.
2. US2: holdet kan få adgang.
3. US3: freelancere kan registreres.
4. US4: freelancere kan logge ind.
5. Polish: rettighedsmatrix-test, CI, målinger og README.

## Notes

- `[P]` betyder forskellige filer og ingen afhængighed af ufærdige opgaver.
- Én commit per logisk skridt med co-author Nola og Johanne. Der pushes aldrig.
- Prompts, der former implementeringen eller løser en væsentlig fejl, logges i ClickUp Prompt-log med "Hvem: Sylvester og co".
