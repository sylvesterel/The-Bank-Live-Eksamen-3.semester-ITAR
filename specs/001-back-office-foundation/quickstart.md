# Quickstart: Fundament for The Back Office

Bruges til at kontrollere, at featuren virker fra ende til anden. Endpoints er beskrevet i
[backend/openapi.yaml](../../backend/openapi.yaml), og tabellerne i [data-model.md](data-model.md).

## Forudsætninger

- Docker Desktop (eller Docker Engine med Compose v2) og `make`
- `make up` opretter `.env` med lokale udviklingsværdier, hvis den mangler. Vil du selv vælge værdierne: `cp .env.example .env`, og udfyld derefter **alle** nøgler i `.env`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `LOGIN_CODE_SECRET` (mindst 32 tegn, fx `openssl rand -hex 32`), `INITIAL_ADMIN_EMAIL` og `INITIAL_ADMIN_NAME`. Resten (database-URL, SMTP, origin) er faste udviklingsværdier i `docker-compose.yml`.

## Start (SC-001, FR-001)

```bash
make up          # bygger og starter db, backend (kører migrationer), frontend, mailpit, swagger
```

| Tjeneste | URL |
|----------|-----|
| App (login) | http://localhost:5173 |
| API | http://localhost:3000/api/health → 200 |
| Swagger UI | http://localhost:8080 |
| Mailpit (fanger mails) | http://localhost:8025 |

## Scenarier

1. **Første administrator og lokal login (US1)**
   - Vælg "Medarbejder", klik "Log ind med Microsoft", og skriv `INITIAL_ADMIN_EMAIL` i popup-vinduet (kun lokalt).
   - **Forventet:** Dashboardet viser dit navn, rollen "Administrator" og menuen Overblik, Freelancere og Medarbejdere. Overblikket viser en tom tilstand. "Log ud" sender dig tilbage til login.
2. **Ukendt medarbejder (US1-3)**
   - Brug udviklings-login med en mail, der ikke er registreret.
   - **Forventet:** En neutral fejlbesked, og der oprettes ingen bruger.
3. **Registrér medarbejder og test roller (US2)**
   - Som administrator: registrér `test@thebank.dk` med rollen Medarbejder, log ud, og log ind som den nye medarbejder.
   - **Forventet:** Menuen har ikke punktet Medarbejdere, og `GET /api/employees` giver 403.
4. **Den sidste administrator kan ikke fjernes (US2-5)**
   - Som eneste administrator: prøv at ændre din egen rolle til Medarbejder.
   - **Forventet:** 409 med en forklarende besked.
5. **Freelancer (US3 og US4)**
   - Som medarbejder: gå til "Artister", opret setuppet "Testartist - Band", og tilføj en person med navn, mail, telefon og relation.
   - Log ud. Vælg "Freelancer", skriv freelancerens mail og tryk "Send kode".
   - Find koden i Mailpit på http://localhost:8025.
   - Skriv koden.
   - **Forventet:** "Mine shows" vises med en tom tilstand. `/api/freelancers` giver 403.
6. **Kode kan ikke genbruges og forkerte forsøg tælles (US4)**
   - Log ud og prøv den samme kode igen. **Forventet:** 401.
   - Bed om en ny kode og tast forkert 5 gange. **Forventet:** Den rigtige kode virker heller ikke bagefter.
7. **Deaktivering afslutter adgang med det samme (FR-014)**
   - Log ind som freelancer i ét vindue.
   - Deaktivér freelanceren som medarbejder i et andet vindue.
   - **Forventet:** Freelancerens næste handling giver 401, og freelanceren sendes til login.
8. **Udviklings-login er blokeret i produktion (FR-008)**
   - Kør `docker compose run --rm --no-deps -e NODE_ENV=production -e AUTH_DEV_LOGIN=true backend node src/server.js`.
   - **Forventet:** Processen stopper med en fejl ved opstart.
9. **Artister, setups og mange-til-mange (US3)**
   - Opret også "Testartist - Duo", og tilføj **samme mail** som i scenarie 5 med en anden relation.
   - **Forventet:** "Freelancere" viser én person med begge setups. Artistsiden viser begge setups med personen.
   - Fjern personen fra "Duo". **Forventet:** Personen findes stadig og er kun i "Band".
   - Opret setuppet "Testartist" (uden " - "). **Forventet:** En forklarende fejl.
10. **Import af artistudtræk (US5)**
   - "Artister" → "Importér udtræk" → vælg `backend/test/fixtures/artists.xlsx`.
   - **Forventet:** En forhåndsvisning med nye artister, setups, freelancere og tilknytninger. Databasen er uændret, indtil du godkender.
   - Godkend. **Forventet:** Artister, setups og personer findes, og ingen har fået mail (Mailpit er tom).
   - Upload samme fil igen. **Forventet:** 0 ændringer, og "Godkend" er deaktiveret.
   - Upload `backend/test/fixtures/artists-invalid.csv`. **Forventet:** Fejlrækker med rækkenummer og grund, og godkendelse er ikke mulig.

## Automatiske tests og lint

```bash
make test        # backend-tests mod en rigtig PostgreSQL-testdatabase
make lint
```

**Forventet:** Begge er grønne. Testene dækker auth-flows, rettighedstabellen, den sidste administrator og blokeringen af udviklings-login i produktion. Se [plan.md](plan.md), afsnittet om test.

## Målinger (succeskriterier)

Tag tid med et stopur, og notér resultatet her, når scenarierne er kørt.

| Kriterium | Måling | Mål | Resultat |
|-----------|--------|-----|----------|
| SC-001 | Fra `git clone` (med `.env` udfyldt) til login-siden vises | < 10 min | |
| SC-002 | Fra login-siden til dashboardet (scenarie 1) | < 30 s | |
| SC-003 | Freelancer fra login-siden til "Mine shows", inklusive at hente koden i Mailpit (scenarie 5) | < 2 min | |
| SC-004 | Registrér en medarbejder og en freelancer (scenarie 3 og 5) | < 1 min hver | |
| SC-009 | Forhåndsvisning af et udtræk med 500 rækker. Samme fil igen efter godkendelse giver 0 ændringer | < 5 s | |

## 3NF-gennemgang (SC-008)

Gå hver tabel i `backend/migrations/001_init.sql` igennem og svar ja/nej:

- Afhænger hver ikke-nøgle-kolonne af hele primærnøglen og kun af den (ingen transitive afhængigheder)?
- Findes nogen oplysning to steder? For eksempel rollenavn uden for `role` eller e-mail uden for `app_user`.
- Gemmes nogen afledt værdi, som kunne beregnes, fx udløb, "nyeste kode" eller "gyldig"?

Resultat (04.12.2026): Ja til første spørgsmål og nej til de to andre for alle 8 tabeller.
- `role` og `security_event_type` er opslagstabeller. Navne og nøgler findes kun her.
- `app_user` er den eneste kilde til mail, navn og aktiv-status.
- `employee` og `freelancer` har kun subtype-attributter (rolle og telefon). Kolonnen `kind` i dem er en konstant, der kun bruges til den sammensatte fremmednøgle, som sikrer, at en bruger kun er én type. Den afhænger af nøglen og gentager ingen ændrelig oplysning.
- `login_code` og `session` gemmer kun tidsstempler og tællere. Udløb, "nyeste" og "gyldig" beregnes ud fra konstanterne i `config/auth.js`.
- `security_event` refererer kun til id'er.

## Stop

```bash
make down        # stopper; data bevares i et navngivet volume
make reset       # stopper og sletter volume (ren database)
```
