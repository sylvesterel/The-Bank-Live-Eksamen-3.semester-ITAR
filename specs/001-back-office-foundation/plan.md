# Implementation Plan: Fundament for The Back Office (login, brugerhåndtering, dashboard)

**Branch**: `001-back-office-foundation` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-back-office-foundation/spec.md`

## Summary

Featuren lægger fundamentet for hele The Back Office. Det består af en Docker Compose-stak, der startes med `make up`: PostgreSQL, Express-API, React-app, Mailpit og Swagger UI.

Featuren leverer:
- **Datamodel**: et 3NF-skema i rene SQL-migrationer.
- **Sessioner**: cookie-baserede sessioner i databasen.
- **Medarbejder-login**: lokal udviklings-login i et modul, så Entra ID kan sættes ind senere.
- **Freelancer-login**: 6-cifret engangskode på mail.
- **Brugerhåndtering**: administratorer håndterer medarbejdere, og alle interne håndterer freelancere.
- **Dashboard-skal**: navigation styret af rolle og tomme tilstande.

`backend/openapi.yaml` er den eneste kilde til både request-validering og Swagger UI. Rettigheder håndhæves i backend efter tabellen i spec'en.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js 26 LTS

**Primary Dependencies**:
- Backend: Express 5, pg, express-openapi-validator, helmet, cors, express-rate-limit, nodemailer
- Frontend: React 19, Vite 8, Tailwind 4 (`@tailwindcss/vite`), react-router 8, `@fontsource/dm-mono`, `@fontsource/inter-tight`

**Storage**: PostgreSQL 18 (navngivet volume på `/var/lib/postgresql`)

**Testing**: `node:test` og global `fetch` mod en rigtig PostgreSQL-testdatabase og Mailpit. ESLint 10.

**Target Platform**: Linux-containere (Docker Compose). Browser: moderne evergreen.

**Project Type**: Webapplikation (frontend, backend og database)

**Performance Goals**: Login → dashboard < 30 s for brugeren (SC-002). API-svar mærkes øjeblikkeligt (< 300 ms lokalt).

**Constraints**:
- Ingen passwords.
- Engangskoder gælder 10 minutter, giver 5 forsøg og må anmodes 3 gange per 15 minutter.
- Sessioner udløber efter 8 timers inaktivitet.
- Udviklings-login er blokeret i produktion.
- Fonte hostes af appen selv.
- Ingen hemmeligheder i repoet.

**Scale/Scope**: Ca. 11 interne brugere, op til ca. 500 freelancere, én backend-instans.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princip | Hvordan planen overholder det | Status |
|---------|-------------------------------|--------|
| I. Produkt og kunde | Ingen showdata og ingen skrivning til SystemOne. Freelancere opretter ikke selv en konto. Svar via mail og link forbliver muligt uden login (senere feature). Honorar indgår ikke. | ✅ |
| II. Rodårsag, genbrug, én kilde | `openapi.yaml` er eneste kilde til validering og dokumentation. Roller og hændelsestyper ligger i opslagstabeller. Auth-konstanter ligger i én config-fil. Stdlib bruges til crypto, test og fetch. Der er intet provider-interface, kun ét modul for medarbejder-login. | ✅ |
| III. Sikkerhed | Skemavalidering ved grænsen og `additionalProperties: false`. Parametriserede queries. Hemmeligheder i env med `.env.example`. Ingen passwords. Koder og tokens gemmes kun som HMAC eller SHA-256. Rettighedstjek i backend for hver route. Rate limiting på auth. `helmet` og `cors` begrænset til frontendens origin. Fejl er generiske uden stack traces. Persondata er kun navn, mail og telefon, og sletteregel er defineret (FR-023). | ✅ |
| III. "Medarbejdere MUST logge ind med Office 365" | Udviklings-login er dækket af undtagelsen i constitution v2.2.1: kun i udviklingsmiljøet, backend nægter at starte i produktion med den slået til, og den ligger isoleret i `auth/employee/`. | ✅ |
| III. "Links til freelancere … tidsbegrænsede" | Engangskoder har samme egenskaber: uforudsigelige, tidsbegrænsede og kun adgang til egne data. | ✅ |
| IV. Små filer, lag | Strukturen er routes → services → repositories. Ingen forretningslogik i routes eller komponenter. Én fil per ansvar, ca. 200 linjer. | ✅ |
| V. Kun nødvendig dokumentation | README med kun formål og `make up`. CLAUDE.md er kort med henvisninger. Ingen ekstra docs ud over spec-mappen. | ✅ |
| VI. Pragmatisk test | Kun auth, autorisation, validering, den sidste administrator og import. Rigtig PostgreSQL og Mailpit, ingen mocks. Ingen UI-tests. | ✅ |
| Tech stack og rammer | React/Vite/Tailwind, Express, PostgreSQL, Compose, Makefile som eneste indgang, tokens i `@theme`, selvhostede fonte, rød kun til handling. Alle dependencies er begrundet i research.md. | ✅ |
| Workflow | Agenter arbejder parallelt på uafhængige dele (se tasks). Små commits med co-author Nola og Johanne. Ingen push. Ét CI-workflow med concurrency og paths. | ✅ |

**Re-check efter udvidelse med artister og import (2026-12-04)**: Upload valideres på type ud fra indhold, størrelse og kolonner (III). Importen er ét modul (`artists/import/`), som kan udskiftes, når SystemOne får et API (I). Intet sendes til freelancere (I: mennesket bevares), og importen kræver menneskelig godkendelse. Persondata er stadig kun navn, mail og telefon. Relation beskriver rollen i et setup og er ikke persondata ud over det nødvendige. `setup.systemone_name` er begrundet i Complexity Tracking. ✅

**Post-design re-check (efter Phase 1)**: Datamodellen er i 3NF uden afledte kolonner, og kontrakten dækker alle krav fra FR-005 til FR-038. Der er ingen nye brud.

## Project Structure

### Documentation (this feature)

```text
specs/001-back-office-foundation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/openapi.yaml   # flyttes til backend/openapi.yaml ved implementering (ét eksemplar)
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
docker-compose.yml           # db, backend, frontend, mailpit, swagger
Makefile                     # up, down, reset, migrate, test, lint, logs
.env.example
eslint.config.js             # én lint-config for begge apps
package.json                 # kun lint-devDependencies
.github/workflows/ci.yml

db/init/01-test-db.sql       # opretter backoffice_test

backend/
├── Dockerfile
├── package.json
├── openapi.yaml             # eneste kilde: validering og Swagger UI
├── migrations/001_init.sql
├── migrations/002_artists.sql   # artist, setup, setup_member
├── src/
│   ├── server.js            # start: config-check → migrate → første admin → listen
│   ├── app.js               # express-app: helmet, cors, json, rate limit, validator, routes, fejl
│   ├── config/
│   │   ├── env.js           # læser og validerer env, blokerer udviklings-login i produktion
│   │   └── auth.js          # konstanter: kodelængde, TTL, forsøg, sessions-TTL
│   ├── db/
│   │   ├── pool.js          # pg Pool og withTransaction
│   │   └── migrate.js
│   ├── http/
│   │   ├── errors.js        # HttpError og fejlhandler (ingen lækage)
│   │   ├── session.js       # læs og sæt cookie, requireAuth
│   │   └── authorize.js     # requireInternal, requireAdmin
│   ├── auth/
│   │   ├── employee/devLogin.route.js    # kun HTTP: kald service, startSession
│   │   ├── employee/devLogin.service.js  # find aktiv medarbejder, hændelser
│   │   ├── freelancer/code.route.js
│   │   ├── freelancer/code.service.js    # returnerer userId; sætter aldrig cookies
│   │   ├── logout.route.js
│   │   └── logout.service.js
│   ├── artists/
│   │   ├── systemoneName.js       # "Artist - Setup" → { artist, setup }, deles ved sidste " - "
│   │   ├── artists.route.js / artists.service.js
│   │   ├── setups.route.js / setups.service.js   # opret setup, tilføj/ret/fjern person
│   │   └── import/
│   │       ├── readTable.js       # .xlsx/.csv → rækker af tekst; filtype ud fra indhold
│   │       ├── parseRows.js       # kolonner, validering, dubletter → { rows, errors }
│   │       ├── planImport.js      # sammenligner med databasen → forhåndsvisning + token (læser kun)
│   │       ├── applyImport.js     # gennemfører planen i én transaktion
│   │       ├── limits.js          # filtyper, maks. størrelse og rækker
│   │       └── import.route.js    # POST preview / apply (rå filbody, express.raw)
│   ├── users/
│   │   ├── me.route.js
│   │   ├── employees.route.js
│   │   ├── employees.service.js   # inkl. invarianten om den sidste administrator
│   │   ├── freelancers.route.js
│   │   └── freelancers.service.js
│   ├── repositories/        # kun SQL: users, employees, freelancers, sessions, loginCodes, securityEvents, artists, setups
│   ├── mail/sendMail.js     # nodemailer-transport, eneste afsendermodul
│   ├── mail/loginCodeMail.js # tekst til kodemail (bruger CODE_TTL_MIN)
│   └── bootstrap/initialAdmin.js
└── test/
    ├── env.js               # sætter DATABASE_URL=TEST_DATABASE_URL, kræver *_test
    ├── helpers.js           # start app, reset db, brugere og sessioner via repositories, læs Mailpit
    ├── devLogin.test.js
    ├── employees.test.js    # roller, den sidste administrator, deaktivering
    ├── freelancers.test.js  # CRUD, GDPR-sletning
    ├── freelancerLogin.test.js
    ├── artists.test.js      # setups, tilknytninger, SystemOne-navn
    ├── artistImport.test.js # preview, apply, filvalidering
    ├── rateLimit.test.js
    ├── fixtures/            # syntetiske udtræk (.csv, .xlsx)
    └── permissions.test.js  # tabeldrevet over rettighedstabellen

frontend/
├── Dockerfile
├── package.json
├── vite.config.js           # react, tailwind, proxy /api
├── index.html
└── src/
    ├── main.jsx             # fonte, router
    ├── index.css            # @import tailwindcss + @theme (eneste sted for tokens)
    ├── api.js               # fetch-wrapper, 401 → login
    ├── auth/useMe.js
    ├── components/          # Logo, Button, Field, Tabs, EmptyState, Layout (sidebar)
    └── pages/
        ├── LoginPage.jsx    # faner: Medarbejder / Freelancer (mail → kode)
        ├── DevLoginDialog.jsx
        ├── OverviewPage.jsx
        ├── EmployeesPage.jsx
        ├── FreelancersPage.jsx
        ├── ArtistsPage.jsx
        ├── ArtistPage.jsx
        ├── ArtistImportPage.jsx
        └── MyShowsPage.jsx
```

**Structure Decision**: Webapplikation med `backend/` og `frontend/` i roden, svarende til constitutionens tre lag. Backend er opdelt efter domæne (`auth/`, `users/`) med routes og services, og al SQL ligger i `repositories/`. Frontend er opdelt i `pages/` og genbrugelige `components/`.

### Frontend-routes (UI-kontrakt)

| Route | Adgang | Indhold |
|-------|--------|---------|
| `/login` | Alle | Faner Medarbejder / Freelancer |
| `/` | Interne | Overblik (tom tilstand) |
| `/freelancere` | Interne | Liste med setups, ret, (de)aktivér; slet kun for administrator. Oprettelse sker under et setup |
| `/medarbejdere` | Administrator | Liste, opret, ret rolle, (de)aktivér |
| `/mine-shows` | Freelancer | Tom tilstand |
| `/artister` | Interne | Liste over artister og setups, opret setup ud fra SystemOne-navn, knap til import |
| `/artister/:id` | Interne | Setups med tilknyttede personer; tilføj person, ret relation, fjern fra setup |
| `/artister/import` | Interne | Upload .xlsx/.csv → forhåndsvisning → godkend |

Frontendens routing er kun UX, og backend afviser alt uden adgang (FR-016). Ved login sendes brugeren videre efter `kind`: interne til `/`, freelancere til `/mine-shows`.

### Sikkerhedsdetaljer, der skal med i implementeringen

- **Fejlkoder**: 401 betyder ikke logget ind, og 403 betyder logget ind uden adgang. En freelancer, der kalder en intern route, får 403.
- **Mails**: Alle mails normaliseres med `trim().toLowerCase()` i service-laget, før de valideres og gemmes.
- **Ens svar**: Ved kodeanmodning svarer routen 202 med det samme, og selve arbejdet kører efter svaret. Svar og svartid er derfor ens for kendt, ukendt, deaktiveret og intern mail. Fejl logges uden selve koden.
- **Kode-verificering**: Sker i én transaktion med `FOR UPDATE` på den nyeste kode, og kun for aktive freelancere. Ukendt mail giver samme 401 som en forkert kode.
- **Middleware-rækkefølge**: `requireAuth` på beskyttede stier, derefter validator (`validateSecurity: false`) og så routes. Ukendte `/api`-stier giver en JSON-404.
- **Lag**: Services returnerer data eller `userId` og sætter aldrig cookies. Kun routes kalder `startSession` og `endSession`.
- **Logning**: Request-logging må ikke logge bodies på `/api/auth/*`.
- **Hemmeligheder**: Kun `LOGIN_CODE_SECRET` er en hemmelighed. Sessionstokens er tilfældige og kræver ingen nøgle.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Root-`package.json` ud over de to apps | Én ESLint-config for begge apps (constitution II, én kilde) | En config per app ville duplikere reglerne. |
| `setup.systemone_name` ved siden af `artist.name` og `setup.name` | Det er SystemOnes eksterne nøgle, som show-CSV'en skal matche tegn for tegn. Den kan ikke genberegnes, fordi navne i Back Office kan ændres uafhængigt af SystemOne. | At beregne den ud fra artist- og setupnavn ville bryde matchet med show-data, så snart nogen retter et navn. |
| Navnelængde og telefonformat står i `openapi.yaml`, som `CHECK` i migrationen og i `artists/import/parseRows.js` | Databasen er sidste forsvar for dataintegritet. Den beskytter også mod fejl i service-koden og manuelle indgreb. | Importfilen går ikke gennem validatoren, så `parseRows` skal selv tjekke rækkerne for at kunne vise fejl per række. Kun API-validering ville lade ugyldige data ind via andre veje. Kun DB-`CHECK` ville give 500 i stedet for en pæn 400. Grænserne ændres sjældent, og en ændring kræver alligevel en migration. |
