# Data Model: Fundament for The Back Office

PostgreSQL. Skemaet ligger i versionerede SQL-migrationer (`backend/migrations/`). Normaliseret til 3NF:
hver ikke-nøgle-attribut afhænger af hele nøglen og kun af nøglen. Afledte værdier (udløb,
"nyeste kode", "aktiv session") gemmes ikke, men beregnes ud fra tidsstempler og konstanter i
`backend/src/config/auth.js`.

## ER-oversigt

```text
artist 1──* setup 1──* setup_member *──1 freelancer      (mange-til-mange via setup_member)

role 1──* employee *──1 app_user 1──1 freelancer
                         │ 1
             ┌───────────┼───────────────┐
             * session   * login_code    * security_event (actor / subject, SET NULL)
                         (kun freelancer)       *──1 security_event_type
```

## Tabeller

### `role` (opslagstabel)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `smallint` PK | |
| `key` | `text` | UNIQUE, NOT NULL, `'admin'` eller `'employee'` |
| `name` | `text` | NOT NULL, visningsnavn: "Administrator" eller "Medarbejder" |

Udfyldes i migrationen. Rollens nøgle er defineret ét sted (FR-015).

### `app_user` (fælles for alle, der kan logge ind)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK, `GENERATED ALWAYS AS IDENTITY` | |
| `kind` | `text` | NOT NULL, `CHECK (kind IN ('employee','freelancer'))` |
| `email` | `text` | NOT NULL, UNIQUE, `CHECK (email = lower(email))`, normaliseres i service (FR-021) |
| `name` | `text` | NOT NULL, 1–200 tegn |
| `is_active` | `boolean` | NOT NULL DEFAULT `true` |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

`UNIQUE (id, kind)` gør det muligt for undertabellerne at referere til `(id, kind)`, så en bruger er præcis én type.

### `employee` (subtype)

| Kolonne | Type | Regler |
|---------|------|--------|
| `user_id` | `bigint` PK | |
| `kind` | `text` | NOT NULL DEFAULT `'employee'`, `CHECK (kind = 'employee')` |
| `role_id` | `smallint` | NOT NULL FK → `role(id)` |

FK `(user_id, kind)` → `app_user(id, kind)` ON DELETE CASCADE.

### `freelancer` (subtype)

| Kolonne | Type | Regler |
|---------|------|--------|
| `user_id` | `bigint` PK | |
| `kind` | `text` | NOT NULL DEFAULT `'freelancer'`, `CHECK (kind = 'freelancer')` |
| `phone` | `text` | NOT NULL, 6–30 tegn, cifre, mellemrum og `+` (FR-022) |

FK `(user_id, kind)` → `app_user(id, kind)` ON DELETE CASCADE.

### `login_code` (engangskoder til freelancere)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `freelancer_user_id` | `bigint` | NOT NULL FK → `freelancer(user_id)` ON DELETE CASCADE |
| `code_hash` | `bytea` | NOT NULL, HMAC-SHA256(kode, `LOGIN_CODE_SECRET`). Koden gemmes aldrig i klartekst. |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |
| `failed_attempts` | `smallint` | NOT NULL DEFAULT 0, `CHECK (failed_attempts >= 0)` |
| `used_at` | `timestamptz` | NULL |

Indeks: `(freelancer_user_id, created_at DESC)`.

Regler, der beregnes i stedet for at blive gemt:
- **Gyldig** betyder, at koden er den nyeste for freelanceren, at `used_at IS NULL`, at `failed_attempts < 5`, og at `created_at > now() - 10 min` (FR-010, FR-012).
- **Grænse for anmodninger**: antal rækker for freelanceren med `created_at > now() - 15 min` skal være < 3.
- Rækker ældre end 24 timer slettes ved hver ny anmodning. Det dækker rigeligt rate-limit-vinduet og holder tabellen lille.

### `session`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `token_hash` | `bytea` | NOT NULL UNIQUE, SHA-256 af det tilfældige cookie-token (32 bytes) |
| `user_id` | `bigint` | NOT NULL FK → `app_user(id)` ON DELETE CASCADE |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |
| `last_seen_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

En session er gyldig, når `last_seen_at > now() - 8 timer`, og brugeren har `is_active`. Det tjekkes i den samme query ved hver forespørgsel (FR-014). Log ud sletter den aktuelle session. Deaktivering sletter alle brugerens sessioner. `last_seen_at` opdateres højst én gang per minut for at undgå en skrivning per forespørgsel.

### `security_event_type` (opslagstabel)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `smallint` PK | |
| `key` | `text` | UNIQUE NOT NULL |

Værdier: `login_succeeded`, `login_failed`, `login_code_requested`, `logout`, `user_created`, `user_updated`, `role_changed`, `user_deactivated`, `user_reactivated`, `freelancer_deleted`.

### `security_event` (FR-024)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `type_id` | `smallint` | NOT NULL FK → `security_event_type(id)` |
| `occurred_at` | `timestamptz` | NOT NULL DEFAULT `now()` |
| `actor_user_id` | `bigint` | NULL FK → `app_user(id)` ON DELETE SET NULL. Den, der udførte handlingen. |
| `subject_user_id` | `bigint` | NULL FK → `app_user(id)` ON DELETE SET NULL. Den, handlingen gjaldt. |

Der gemmes ingen mail, kode, IP-adresse eller fritekst. Mislykket login for en ukendt mail logges uden subject. Når en freelancer slettes, bliver referencerne NULL, så loggen ikke kan føre tilbage til personen (GDPR, FR-023).

### `artist` (migration `002_artists.sql`)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `name` | `text` | NOT NULL, UNIQUE, 1–200 tegn |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

### `setup`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `artist_id` | `bigint` | NOT NULL FK → `artist(id)` ON DELETE RESTRICT |
| `name` | `text` | NOT NULL, 1–200 tegn, `UNIQUE (artist_id, name)` |
| `systemone_name` | `text` | NOT NULL, UNIQUE, 1–300 tegn. Uændret fra kilden (kun trim), fx "Ella August - Band" |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

**3NF-begrundelse for `systemone_name`**: Kolonnen er ikke afledt af `artist.name` og `setup.name`. Den er SystemOnes eksterne nøgle og skal matche show-CSV'en tegn for tegn (constitution I: SystemOne er sandheden). Artist- og setupnavn læses ud af den ved oprettelse, men den genberegnes aldrig. Omdøbes en artist eller et setup senere i Back Office, ændres SystemOne-navnet ikke, fordi det kun kan ændres i SystemOne.

### `setup_member` (tilknytning, mange-til-mange)

| Kolonne | Type | Regler |
|---------|------|--------|
| `setup_id` | `bigint` | NOT NULL FK → `setup(id)` ON DELETE CASCADE |
| `freelancer_user_id` | `bigint` | NOT NULL FK → `freelancer(user_id)` ON DELETE CASCADE |
| `relation` | `text` | NOT NULL, 1–100 tegn, fx "Trommeslager" |

PK `(setup_id, freelancer_user_id)`. Indeks på `freelancer_user_id`.
Sletning af en freelancer (GDPR) fjerner tilknytningerne via CASCADE.

`security_event_type` udvides med `artists_imported`.

## Tilstandsovergange

```text
app_user.is_active:   true ──deaktivér──▶ false ──genaktivér──▶ true
                      (deaktivér ⇒ DELETE session WHERE user_id = …)

freelancer:           oprettet ──(admin) slet──▶ fjernet (CASCADE: session, login_code;
                                                  security_event → SET NULL)

login_code:           udstedt ─┬─ korrekt kode ─────────────▶ brugt (used_at)
                               ├─ 5 forkerte forsøg ─────────▶ ugyldig (beregnet)
                               ├─ ny kode udstedt ───────────▶ ugyldig (ikke nyeste)
                               └─ 10 min ────────────────────▶ udløbet (beregnet)
```

## Invarianter, der håndhæves i service-laget (i én transaktion)

- **Mindst én aktiv administrator (FR-019)**: Ved rolleændring eller deaktivering af en administrator låses administrator-rækkerne med `SELECT … FOR UPDATE`. Ændringen afvises, hvis resultatet ville være 0 aktive administratorer.
- **Unik mail i hele systemet (FR-021)**: Håndhæves af UNIQUE på `app_user.email`. Service-laget oversætter brud på den til 409.
- **Første administrator (FR-004)**: Hvis der ved opstart ikke findes nogen **aktiv** administrator, gøres `INITIAL_ADMIN_EMAIL` til aktiv administrator:
  - Er mailen ny, oprettes medarbejderen med `INITIAL_ADMIN_NAME`.
  - Er den allerede en medarbejder, aktiveres vedkommende og får rollen admin.
  - Tilhører den en freelancer, stopper processen med en klar fejl.
  Det kan køres flere gange uden at ændre noget.
- **Id'er**: `bigint` returneres som `Number` i JS. Det sættes én gang med `pg.types.setTypeParser(20, Number)` og er sikkert under 2^53.
- **Rollenavn**: API'et returnerer både `role` (key) og `roleName` (fra `role.name`), så frontend aldrig mapper selv.
