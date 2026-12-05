# Research: Fundament for The Back Office

Versioner er tjekket 2026-12-04 mod npm-registret, Docker Hub og officielle docs. Stack (React + Vite +
Tailwind, Node + Express, PostgreSQL, Docker Compose, Makefile) er låst af constitution. Her
dokumenteres kun de valg, der ligger inden for den ramme.

## 1. Runtime-versioner

- **Decision**: Node **26 LTS** (`node:26-alpine`), PostgreSQL **18** (`postgres:18-alpine`), Express **5.x**.
- **Rationale**: Node 26 er Active LTS (siden 2026-10-28). PostgreSQL 18.7 er moden. 19.0 udkom 2026-11-19, og en .0-udgivelse er unødig risiko i et eksamensprojekt. Express 5 er `latest` på npm.
- **Alternatives**: Node 24 (maintenance, kortere levetid) og PostgreSQL 19 (for ny).
- **Note**: Fra version 18 skal PostgreSQL-volumen mountes på `/var/lib/postgresql`, ikke `…/data`. Ellers bevares data ikke.

## 2. Request-validering og API-dokumentation (én kilde)

- **Decision**: `backend/openapi.yaml` er eneste kilde. Validatoren kører med `validateSecurity: false`, fordi cookie-tjekket kræver `cookie-parser` og ellers ville være et andet sted end `requireAuth`. Det er derfor `requireAuth` alene, der håndhæver auth. `requireAuth` mountes på beskyttede stier *før* validatoren, så anonyme kald får 401 og ikke 400 med skemadetaljer. `express-openapi-validator` (5.6.x, understøtter Express 5) validerer alle requests mod filen ved grænsen. Swagger UI kører som containeren `swaggerapi/swagger-ui` med `SWAGGER_JSON=/spec/openapi.yaml` på port 8080. `additionalProperties: false` på alle request bodies.
- **Rationale**: Constitution II kræver ét sted per regel, og constitution III kræver skemavalidering på backend. Kravene i ClickUp (A3, A4, I7) kræver OpenAPI og Swagger UI i en container. Med zod plus en separat OpenAPI-fil ville skemaerne findes to steder.
- **Alternatives**: zod plus en håndskrevet OpenAPI-fil (dobbelt definition) og zod-to-openapi (ekstra lag og en ekstra dependency).
- **Kendt begrænsning**: På Express 5 konverteres query-parametre ikke til skemaets typer (issue #969). Featuren har ingen query-parametre. Kommer der nogen senere, konverteres de i handleren.

## 3. Sessioner

- **Decision**: Egen `session`-tabel. Tokenet er 32 tilfældige bytes (`crypto.randomBytes`), og serveren gemmer kun dets SHA-256. Det sendes som cookien `bo_session`: `HttpOnly`, `SameSite=Strict`, `Secure` uden for lokal udvikling og `Path=/`. Udløb er 8 timers inaktivitet, beregnet ud fra `last_seen_at`. Hver forespørgsel slår sessionen op sammen med `is_active`.
- **Rationale**: FR-014 kræver, at deaktivering virker med det samme. Det kan en stateless JWT ikke uden en sortliste. Tabellen er få linjer kode, og den kræver ingen ny dependency. Cookien sættes med Express' `res.cookie`. Den ene cookie læses med en lille funktion i stedet for `cookie-parser`. SameSite=Strict og samme origin (Vite-proxy) beskytter mod CSRF uden tokens.
- **Alternatives**: `express-session` med `connect-pg-simple` (to dependencies og et skema, vi ikke styrer) og JWT (kan ikke trækkes tilbage).

## 4. Engangskode på mail (freelancere)

- **Decision**: Koden laves med `crypto.randomInt(0, 1_000_000)` og nulfyldes til 6 cifre. Serveren gemmer `HMAC-SHA256(kode, LOGIN_CODE_SECRET)`, og koder sammenlignes med `crypto.timingSafeEqual`. Konstanterne ligger i `backend/src/config/auth.js`: gyldighed 10 minutter, 5 forsøg per kode og 3 anmodninger per 15 minutter. Routen svarer 202 med det samme og kører arbejdet (opslag, kode, mail) efter svaret. Svartiden afslører derfor ikke, om mailen findes. Fejl i det efterfølgende arbejde logges uden koden. Verificering sker i én transaktion med `SELECT … FOR UPDATE` på den nyeste kode, så samtidige gæt ikke kan omgå grænsen på 5 forsøg, og kun aktive freelancere kan logge ind.
- **Rationale**: En almindelig hash af 6 cifre kan knækkes øjeblikkeligt. Med en HMAC og en hemmelig nøgle fra env er en lækket database ikke nok. Alt bygger på standardbiblioteket.
- **Alternatives**: bcrypt/argon2 (unødigt for koder, der lever i 10 minutter og er begrænset til 5 forsøg), magic link (brugeren har valgt kode) og TOTP-app (fravalgt i afklaringen).

## 5. Mail

- **Decision**: `nodemailer` (10.x) bag ét modul, `backend/src/mail/sendMail.js`, med SMTP-konfiguration fra env. Lokalt fanger **Mailpit** (`axllent/mailpit`) alt på SMTP-port 1025 med UI og API på 8025. Testene læser koden via `GET /api/v1/message/latest`.
- **Rationale**: FR-013 kræver ét udskifteligt mailmodul og lokal opfangning. Office 365 understøtter SMTP med OAuth senere, så det samme modul kan bruges ved at skifte konfigurationen. Testen bruger rigtig mailafsendelse i stedet for en mock (constitution VI).
- **Alternatives**: Egen SMTP-klient (genopfinder hjulet) og Microsoft Graph SDK nu (uden for scope).

## 6. Rate limiting

- **Decision**: `express-rate-limit` (8.x) per IP på login-endpoints, 20 per 15 minutter. Dev-login og kodeverificering tæller kun **mislykkede** forsøg (`skipSuccessfulRequests`), så kolleger bag samme kontor-IP ikke låser hinanden ude. Kodeanmodning tæller alle kald, fordi den altid svarer 202. Log ud begrænses ikke, fordi den ikke kan brute-forces og ellers kan låse brugere inde. Konstanterne ligger i `config/auth.js`, og `createApp(config, { authIpLimit })` lader testene sætte en høj grænse. `app.set('trust proxy', TRUST_PROXY)`, og Vite-proxyen sender `X-Forwarded-For` (`xfwd: true`). Så er "per afsender" den rigtige klient og ikke proxyen. Grænserne per mail og per kode tælles i databasen (se data-model). Standard-MemoryStore bruges.
- **Rationale**: Constitution III kræver rate limiting på auth-endpoints. Én backend-instans er nok til 11 interne brugere og 500 freelancere. Grænserne per konto skal overleve en genstart og ligger derfor i databasen.
- **Alternatives**: Redis-store (der er ingen behov for flere instanser) og en egen limiter (genopfinder).
- Markeres i koden med `ponytail: in-memory store, skift til delt store ved flere instanser`.

## 7. Lokal udviklings-login og udskiftelig medarbejder-login

- **Decision**: Login for medarbejdere er ét modul, `backend/src/auth/employee/`, med én funktion: "find aktiv medarbejder ud fra en bekræftet identitet". I denne feature findes kun dev-varianten, `POST /api/auth/dev-login {email}`, som mountes kun når `AUTH_DEV_LOGIN=true`. Config-modulet stopper processen ved opstart, hvis `NODE_ENV=production` og `AUTH_DEV_LOGIN=true`. Entra ID tilføjes senere som en ny route i samme modul, og sessioner, rettigheder og brugerhåndtering ændres ikke (FR-009).
- **Rationale**: Det er den mindste konstruktion, der opfylder FR-008 og FR-009. Et provider-interface med kun én implementering er ikke nødvendigt nu (constitution II).
- **Alternatives**: En mock-OIDC-server i Docker (meget opsætning for en dev-genvej).

## 8. Migrationer

- **Decision**: Nummererede SQL-filer i `backend/migrations/` (`001_init.sql` …). Et lille script, `backend/src/db/migrate.js` (ca. 40 linjer), kører filerne i rækkefølge, hver i sin egen transaktion, og registrerer dem i `schema_migrations`. Det køres ved start af backend-containeren og via `make migrate`. Der er kun "op"-migrationer.
- **Rationale**: Det dækker FR-002 og ClickUp T6 uden en dependency. Kravet er kun at "anvende i rækkefølge én gang". Ren SQL gør 3NF-skemaet læsbart i sig selv.
- **Alternatives**: `node-pg-migrate` (ekstra dependency og JS-DSL, vi ikke har brug for) og Prisma/Knex (ORM eller query builder, unødigt ved parametriseret `pg`).

## 9. Databaseadgang

- **Decision**: `pg` (8.x) `Pool` i `backend/src/db/pool.js` og en `withTransaction(fn)`-hjælper. Alle queries bruger parametre i `$1`-stil og ligger i `backend/src/repositories/`.
- **Rationale**: Det opfylder constitution III og IV (data-adgang adskilt) og er den mindste løsning.

## 10. Frontend

- **Decision**: React 19 + Vite 8 + Tailwind 4 via `@tailwindcss/vite`. Tokens fra mockuppen (`paper`, `ink`, `muted`, `soft`, `canvas`, `mint`, `alert` og fonte) defineres én gang i `frontend/src/index.css` under `@theme`. Router er `react-router` 8 (import fra `react-router`). Fonte er DM Mono og Inter Tight (OFL) via `@fontsource/dm-mono` og `@fontsource/inter-tight`, bundlet af Vite og dermed hostet af appen selv. Vite-devserveren proxyer `/api` til backend, så alt er samme origin.
- **Rationale**: Constitution kræver tokens ét sted, selvhostede fonte og en mockup, der kun er reference. Den samme origin gør cookie-auth simpel. CORS sættes stadig til `FRONTEND_ORIGIN` som krævet.
- **Alternatives**: Kopiere woff2-filer manuelt (Fontsource er det samme med versionering) og en dataloader eller TanStack Query (unødig ved en håndfuld kald, en lille `api.js`-fetch-wrapper er nok).

## 11. Test

- **Decision**: Backend bruger `node:test` (stabil i Node 26) og global `fetch` mod appen startet på en tilfældig port, mod en rigtig PostgreSQL-database `backoffice_test` (oprettet af et init-script i db-containeren) og mod Mailpit. `node --import ./test/env.js --test 'test/**/*.test.js'`: `env.js` sætter `DATABASE_URL` til `TEST_DATABASE_URL` og stopper, hvis databasenavnet ikke ender på `_test`, så testene aldrig kan tømme udviklingsdatabasen. Test-hjælperne opretter brugere og sessioner direkte via repositories og afhænger derfor ikke af routes fra senere historier. Der laves ingen frontend-tests i denne feature, fordi den kun er UI-markup (constitution VI).
- **Testområder**: freelancer-kodeflow (ok, genbrug, 5 forkerte, ny kode ugyldiggør gammel, grænse for anmodninger, ens svar for ukendt mail), udviklings-login (afvist for ukendt eller deaktiveret, blokeret i produktion), rettighedstabellen (én tabeldrevet test over alle endpoints og roller), den sidste administrator, øjeblikkelig deaktivering og GDPR-sletning (sletning med SET NULL).
- **Alternatives**: Jest/Vitest og supertest (overflødige med `node:test` og `fetch`).

## 12. Lint og CI

- **Decision**: ESLint 10 med flad config, én `eslint.config.js` i roden. `make lint` kører den i en `node:26-alpine`-container, så kun Docker og make kræves på værten. Lockfiles genereres i en container og committes, så `npm ci` virker. (backend og frontend, plus `eslint-plugin-react-hooks` flat preset). Den ligger i en root-`package.json`, der kun har lint-devDependencies. GitHub Actions bruger ét workflow, `.github/workflows/ci.yml`, med `push: main` og `pull_request`, `concurrency` med cancel-in-progress og `paths`-filtre (ikke `docs/**`, `specs/**` eller `*.md`). Jobbet skriver en CI-`.env` og kører de samme Makefile-mål som lokalt: `make up`, `make lint`, `make test` og `make down`. Kommandoerne er dermed defineret ét sted.
- **Rationale**: Det opfylder constitution "Udviklingsworkflow" (et simpelt og billigt workflow).

## 13. Første administrator

- **Decision**: Ved opstart, efter migrationerne, oprettes `INITIAL_ADMIN_EMAIL` og `INITIAL_ADMIN_NAME` i én transaktion, hvis der ikke findes nogen administrator. Uden de to env-variabler og uden en administrator stopper processen med en klar fejl.
- **Rationale**: Det opfylder FR-004 uden adgang til databasen og uden et seed-script.

## 14. Import af artistudtræk: filformater

- **Decision**: `.xlsx` læses med `read-excel-file@^9.3` (`read-excel-file/node`, `readSheet(buffer)`). `.csv` læses af en egen parser på ca. 25 linjer i `artists/import/readTable.js`. Den håndterer anførselstegn og `""`, CRLF/LF, linjeskift i anførselstegn, UTF-8-BOM og `;` eller `,` (det tegn, der står flest af i overskriften). Tekst afkodes med `new TextDecoder('utf-8', { fatal: true })`, så en CSV i Windows-1252 afvises med "Gem filen som CSV UTF-8" i stedet for at give forkerte æ, ø og å.
- **Rationale**: Brugeren har en .xlsx, og SystemOne kan også eksportere CSV. `read-excel-file` er aktivt vedligeholdt (9.3.20, 2026-11-19), har 0 advisories og 7 pakker, og den understøtter ESM og Buffer. Filen har kun 5 kolonner, så en CSV-pakke er ikke værd at tilføje.
- **Alternatives**:
  - `exceljs`: forældet, 193 pakker, 2 advisories.
  - npm-pakken `xlsx`: forældet, 1 high advisory.
  - SheetJS fra CDN: URL-dependency, som audit ikke kan følge.
  - `csv-parse`: unødig til 5 faste kolonner.
- **Filtype**: Afgøres ud fra indholdet. Starter filen med `PK\x03\x04` (ZIP), er det .xlsx. Ellers er det CSV, hvis den er gyldig UTF-8. Overskriften skal derefter indeholde Artist, Navn, Email, Telefon og Relation i vilkårlig rækkefølge og uden hensyn til store og små bogstaver.
- **Celler**: Alle celler normaliseres med `String(c ?? '').trim()`. Telefon kan komme som tal fra Excel.
- **Grænser**: højst 2 MB (body-parser giver 413, som får en specifik besked) og højst 5000 rækker (zip-bomb-værn). En tom body giver 400.

## 15. Upload uden multer

- **Decision**: Klienten sender filen som rå body med `Content-Type` sat ud fra filendelsen. Det er `text/csv` for .csv og `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` for .xlsx. `file.type` bruges ikke, fordi Windows sender `application/vnd.ms-excel` eller tomt for .csv. Serveren mounter `requireAuth` og `express.raw({ type: IMPORT_TYPES, limit: '2mb' })` på `/api/artist-imports` før validatoren. I OpenAPI er bodyen `type: string, format: binary` for `text/csv`, `application/vnd.ms-excel` og xlsx-typen.
- **Rationale**: Det er bevist lokalt med Express 5.3 og express-openapi-validator 5.6.2: bodyen forbliver en Buffer, forkert type giver 415, og en for stor fil giver 413. Der kræves ingen ny dependency.

## 16. Forhåndsvisning og godkendelse uden mellemlagring

- **Decision**: `POST /api/artist-imports/preview` læser filen og beregner en plan ud fra databasen uden at ændre noget. Den returnerer planen og et `token`, som er SHA-256 af planens kanoniske JSON. `POST /api/artist-imports/apply?token=…` modtager samme fil igen og beregner planen på ny i en transaktion med låse. Planen gennemføres kun, hvis den har samme token, og ellers svarer den 409 "Data er ændret siden forhåndsvisningen". Har filen ugyldige rækker, giver apply 400.
- **Rationale**: Der er ingen tabel med ventende importer, ingen oprydning og ingen 3NF-spørgsmål. FR-035 (afvis, hvis data er ændret) opfyldes direkte af token-sammenligningen.
- **Alternatives**: En tabel med ventende importer var mere state og krævede oprydning og sletning af persondata.
