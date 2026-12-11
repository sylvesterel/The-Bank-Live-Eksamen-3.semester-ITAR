# Data Model: Shows

Udvider skemaet fra [001](../001-back-office-foundation/data-model.md) med migrationen
`backend/migrations/003_shows.sql`. Skemaet er stadig i 3NF:
- Godkendelsestrin, opgaver, frister og showstatus ("Godkendt") gemmes ikke. De beregnes ud fra tidsstempler (se "Afledte værdier").
- Kun runden (`review_round`) har egen tilstand, fordi godkendelse af trin og "sprunget over" er beslutninger, der ikke kan udledes af andet.

## ER-oversigt

```text
artist 1──* setup 1──* show 1──* show_change *──1 show_import
  │ *                      │ 1
  │ agent (0..1)           └──* correction
  ▼
employee ◀── app_setting.responsible_coordinator (0..1)

show_field (opslag) 1──* show_change.field_key, correction.field_key
review_round (ugens runde, se "Udvidelse: Ugens runde")
```

## Tabeller

### `show_field` (opslagstabel)

| Kolonne | Type | Regler |
|---------|------|--------|
| `key` | `text` PK | fx `start_date`, `venue`, `fee` |

Værdierne er de felter, der kan ændres eller rettes: `setup`, `venue`, `city`, `start_date`, `end_date`, `time_text`, `set_length`, `setup_text`, `notes`, `stage`, `systemone_status`, `fee`, `breakeven`, `currency`, `visibility`. Det samme mønster bruges i 001 til `security_event_type`.

Hvert felts kolonne, kolonnenavn i filen, dansk label og parser er defineret ét sted: `backend/src/shows/fields.js`. Både import og rettelser bruger den (se Complexity Tracking i plan.md).

### `show`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `setup_id` | `bigint` | NOT NULL FK → `setup(id)` ON DELETE RESTRICT |
| `venue` | `text` | NULL, ≤ 300 |
| `city` | `text` | NULL, ≤ 200 |
| `start_date` | `date` | NOT NULL |
| `end_date` | `date` | NOT NULL, `CHECK (end_date >= start_date)`. Sættes til `start_date`, hvis Slut Dato er tom |
| `time_text` | `text` | NULL, ≤ 200. Fri tekst som i SystemOne ("TBC", "09.00 - 18.00") |
| `set_length` | `text` | NULL, ≤ 200 |
| `setup_text` | `text` | NULL, ≤ 200. Kolonnen "Setup" (fx "Solo - Laurits er med") |
| `notes` | `text` | NULL, ≤ 2000 |
| `stage` | `text` | NULL, ≤ 2000. Kolonnen "Scene", der kan indeholde lange beskeder |
| `systemone_status` | `text` | NULL, ≤ 100, fx "Bekræftet" |
| `fee` | `numeric(12,2)` | NOT NULL DEFAULT 0, `CHECK (fee >= 0)` (FR-036) |
| `breakeven` | `numeric(12,2)` | NULL, `CHECK (breakeven >= 0)` |
| `currency` | `text` | NULL, ≤ 10 |
| `visibility` | `text` | NULL, ≤ 50. Uændret kode fra SystemOne, fx "IE-" |
| `presence` | `text` | NOT NULL DEFAULT `'present'`, `CHECK (presence IN ('present','missing','cancelled'))` |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

Indeks: `(setup_id, start_date)` (matching og artistfilter) og `(start_date)` (listen).

`presence` er SystemOne-tilstanden:
- `missing` betyder, at showet ikke var i seneste udtræk.
- `cancelled` betyder, at fraværet er godkendt.

Den kan ikke udledes af `show_change`, fordi godkendte ændringer kun er historik.

### `show_import`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `imported_by` | `bigint` | NULL FK → `app_user(id)` ON DELETE SET NULL |
| `imported_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

Antal nye, ændrede og manglende shows gemmes ikke. De tælles i `show_change` per `import_id`.

### `show_change`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `show_id` | `bigint` | NOT NULL FK → `show(id)` ON DELETE CASCADE |
| `import_id` | `bigint` | NOT NULL FK → `show_import(id)`. Den seneste import, der rørte ændringen |
| `kind` | `text` | NOT NULL, `CHECK (kind IN ('new','changed','missing','returned'))` |
| `field_key` | `text` | NULL FK → `show_field(key)`. `CHECK ((kind = 'changed') = (field_key IS NOT NULL))` |
| `old_value` | `text` | NULL. Senest godkendte værdi som visningstekst |
| `new_value` | `text` | NULL. Værdien fra seneste import som visningstekst |
| `coordinator_approved_at` / `_by` | `timestamptz` / `bigint` FK `app_user` SET NULL | NULL |
| `sent_to_agent_at` | `timestamptz` | NULL |
| `agent_approved_at` / `_by` | `timestamptz` / `bigint` FK `app_user` SET NULL | NULL |

`CHECK`:
- `sent_to_agent_at` kræver `coordinator_approved_at`.
- `agent_approved_at` kræver `sent_to_agent_at`.

Unik afventende ændring (FR-014): `UNIQUE NULLS NOT DISTINCT (show_id, kind, field_key) WHERE agent_approved_at IS NULL`.

Værdierne gemmes som tekst, fordi de kun bruges til visning (gammel → ny). De typede værdier står på `show`.

### `correction`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `show_id` | `bigint` | NOT NULL FK → `show(id)` ON DELETE CASCADE |
| `field_key` | `text` | NOT NULL FK → `show_field(key)` |
| `systemone_value` | `text` | NULL. Den senest importerede værdi fra SystemOne. Bevares, når en åben rettelse erstattes, og opdateres kun af import |
| `corrected_value` | `text` | NOT NULL. Valideret med feltets parser fra `fields.js` |
| `created_by` / `created_at` | `bigint` FK `app_user` SET NULL / `timestamptz` | |
| `applied_at` | `timestamptz` | NULL. Hvornår showet fik den rettede værdi: ved oprettelsen for en agentrettelse (showet er i en åben tjek-up), ved "udført" for en koordinatorrettelse |
| `resolution` | `text` | NULL = åben. `CHECK (resolution IN ('done','import','rejected'))` |
| `resolved_by` / `resolved_at` | `bigint` FK `app_user` SET NULL / `timestamptz` | NULL, sat sammen med `resolution` |
| `reject_reason` | `text` | 1–500 tegn. `CHECK ((resolution = 'rejected') = (reject_reason IS NOT NULL))` |

Højst én åben rettelse per felt (FR-019): `UNIQUE (show_id, field_key) WHERE resolution IS NULL`. En ny rettelse af samme felt opdaterer den åbne række.

### `artist` (udvidet)

| Kolonne | Type | Regler |
|---------|------|--------|
| `agent_user_id` | `bigint` | NULL FK → `employee(user_id)` ON DELETE SET NULL |

En deaktiveret agent tæller som "ingen agent". Det beregnes ved læsning ud fra `app_user.is_active` (FR-023, edge case).

### `app_setting` (én række)

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `boolean` PK | DEFAULT `true`, `CHECK (id)`, så der højst er én række |
| `responsible_coordinator_user_id` | `bigint` | NULL FK → `employee(user_id)` ON DELETE SET NULL |

Rækken indsættes af migrationen.

### `security_event_type` (udvidet)

Nye nøgler: `shows_imported`, `show_changes_approved`, `correction_created`, `correction_resolved`, `agents_notified`, `artist_agent_changed` og `settings_changed` (FR-037).

## Afledte værdier

| Værdi | Beregning |
|-------|-----------|
| Ændringens trin | `coordinator_approved_at IS NULL` → afventer koordinator. Ellers `agent_approved_at IS NULL` → afventer agent (sendt, hvis `sent_to_agent_at` er sat). Ellers godkendt |
| Showets status | `presence = 'cancelled'` → Aflyst. En ændring, der ikke er agentgodkendt → afventer. Ellers Godkendt (FR-027). Åbne agentrettelser blokerer ikke (BPMN, parallelt) |
| Artist klar til agent | Ingen ændringer, der afventer koordinator, og ingen åbne koordinatorrettelser (`applied_at IS NULL`) på artistens shows. Åbne agentrettelser blokerer ikke (FR-024) |
| Agentrettelse | En rettelse oprettet fra en tjek-up (`checkup: true`). Serveren afviser den med 409, hvis showet ikke har sendte, ikke agentgodkendte ændringer. Alle andre er koordinatorrettelser |
| Ansvarlig | Agent eller koordinator fra `app_setting`. Er ingen koordinator valgt, er ansvarlig "Administratorer" (rollen), så intet står uden ansvarlig (constitution I) |
| Opgave "Ret i SystemOne" | Findes, når der er åbne rettelser. Frist: ældste `created_at` + 1 arbejdsdag |
| Opgave "Tjek-up" per artist | Findes, når der er sendte, ikke agentgodkendte ændringer. Ansvarlig er artistens aktive agent, ellers den ansvarlige koordinator. Frist: ældste ikke-agentgodkendte `sent_to_agent_at` + 2 arbejdsdage (nye afsendelser forlænger den ikke) |
| Arbejdsdag | Mandag til fredag. Helligdage tælles ikke med (se research.md) |

## Tilstandsovergange

```text
show_change (per show, felt):
  oprettet ──koordinator godkender──▶ afventer agent ──send──▶ sendt ──agent godkender──▶ godkendt
     ▲                 │                                  │
     └──── ny import ændrer feltet igen (nulstil koordinator- og afsendelsestidspunkt, behold old_value)
  ny import sætter feltet tilbage til old_value ⇒ ændringen slettes (FR-014)

show.presence:
  present ──umatchet kommende show──▶ missing ──godkendt af agent──▶ cancelled
     ▲                                  │ matches igen (før godkendt): slet "missing", presence = present
     └──── matches igen efter godkendelse: "returned"-ændring, presence = present ◀──┘
  cancelled markeres aldrig "missing" igen.
  Afventende "new" eller "returned" absorberer feltændringer: ingen "changed" for samme show (FR-014).

correction (koordinator):  åben ──"Rettet i SystemOne" + OK──▶ done (show sættes, applied_at)
correction (agent):        åben + applied_at (show sat straks) ──OK──▶ done (intet at sætte)
begge:  ──import indeholder corrected_value──▶ import
        ──afvis med begrundelse──▶ rejected (agentrettelse: show tilbage til systemone_value)

```

## Invarianter i service-laget (én transaktion)

- **Import (FR-006, FR-010)**: Hele importen kører under samme advisory lock som artistimporten, fordi den kan oprette setups. Planen beregnes igen under låsen, og tokenet sammenlignes.
- **Rettelse oprettet (FR-018)**: `checkup: true` kræver, at showet har sendte, ikke agentgodkendte ændringer, ellers 409. Så sættes showets kolonne straks, og `applied_at` sættes, alt under importlåsen. En ny rettelse af samme felt opdaterer `corrected_value` og bevarer `systemone_value`.
- **Rettelse udført (FR-021)**: Er `applied_at` NULL, sættes showets kolonne til den parsede `corrected_value`. Rettelsen lukkes med `done`. Der laves ingen `show_change`.
- **Afvist agentrettelse (FR-019)**: Showets kolonne sættes tilbage til `systemone_value`.
- **Import og åben rettelse på feltet**:
  - Er importens værdi lig med `corrected_value`, lukkes rettelsen med `import`.
  - Er den lig med `systemone_value`, og rettelsen er anvendt (`applied_at`), er det ingen ændring. Agentens værdi står (FR-021, BPMN parallelt).
  - Ellers (en tredje værdi) bliver det en almindelig ændring. Showet får importens værdi, `systemone_value` opdateres, og `applied_at` nulstilles. Rettelsen forbliver åben som en koordinatorrettelse, der ikke er anvendt, så "Rettet i SystemOne" sætter feltet igen.
- **Send til agenter (FR-024, FR-025)**: Rækkerne for klare artister låses med `FOR UPDATE`, `sent_to_agent_at` sættes, og rundens trin 4 sættes (se "Udvidelse: Ugens runde"). Mails sendes efter commit, så en mailfejl ikke ruller godkendelser tilbage. Fejl logges.

## Udvidelse: Ugens runde (migration `004_rounds.sql`)

Erstatter `monday_task`, som slettes. Der findes ingen produktionsdata endnu.

### `review_round`

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `week_start` | `date` | NOT NULL. Mandag i den uge, runden åbnede |
| `opened_at` | `timestamptz` | NOT NULL DEFAULT `now()` |
| `opened_by` | `bigint` | NULL FK → `app_user(id)` SET NULL. NULL = åbnet af mandagstimeren |
| `upload_done_at` / `_by` | `timestamptz` / `bigint` FK SET NULL | Trin 1, sat af importens "OK" |
| `review_done_at` / `_by` | | Trin 2 |
| `corrections_done_at` / `_by` | | Trin 3 |
| `sent_at` / `_by` | | Trin 4, sat af "Send til agenter" |
| `checkups_done_at` / `_by` | | Trin 5 |
| `closed_at` / `_by` | | Trin 6 eller anden lukning |
| `outcome` | `text` | NULL = åben. `CHECK (outcome IN ('done','up_to_date','skipped'))`, sat sammen med `closed_at` |

`CHECK`-regler håndhæver rækkefølgen og udfaldene:
- Hvert trins tidspunkt kræver det forriges.
- `'done'` kræver `checkups_done_at`.
- `'skipped'` kræver `sent_at IS NULL`.
- `'up_to_date'` kræver `review_done_at IS NULL` (analyse C1).

**Åbne runder**: Højst én runde før afsendelse er åben: `CREATE UNIQUE INDEX ON review_round ((true)) WHERE outcome IS NULL AND sent_at IS NULL`. Runder på trin 5–6 kan køre side om side med næste uges runde, så én agent, der ikke svarer, ikke blokerer de andre (analyse H1, ClickUp F14). Den aktive runde er den åbne runde uden `sent_at`. Opfølgende runder er åbne runder med `sent_at`.

Hvert trin er en kolonne og ikke en række i en trintabel, fordi trinene er faste (BPMN). Databasen kan så håndhæve rækkefølgen direkte. En generisk trintabel ville være en spekulativ abstraktion (constitution II).

### Nye kolonner

| Tabel | Kolonne | Regler |
|-------|---------|--------|
| `show_change` | `round_id` | NULL FK → `review_round(id)`. Sættes sammen med `sent_to_agent_at` (den runde, ændringen blev sendt i). FR-014-nulstillingen sætter den til NULL sammen med `sent_to_agent_at` (analyse C2) |
| `correction` | `round_id` | NULL FK → `review_round(id)`. Kun for agentrettelser: runden for de sendte ændringer på showet. Koordinatorrettelser har NULL (analyse C3) |
| `correction` | `notified_at` | NULL. Hvornår agentrettelsen var med i en mail til koordinatoren (FR-026, analyse M2) |

`security_event_type` får `round_step_approved` og `round_skipped`.

### Trinenes betingelser (beregnes i `rounds/conditions.js`, gemmes ikke)

**Rundens artister**: de artister, der har ændringer, som afventer koordinatoren, eller ændringer sendt i runden. Status vurderes i denne rækkefølge:
- `released`: tjekket og sendt videre af koordinatoren (`round_artist`).
- `checked`: alle rundens sendte ændringer er agentgodkendt.
- `sent`: har sendte, ikke godkendte ændringer.
- `pending`: har ændringer, der afventer koordinatoren.
- `approved`: koordinatorgodkendt, ikke sendt.

| Trin | Kan godkendes, når |
|------|--------------------|
| 2 Gennemgå | Trin 1 er godkendt, og ingen artist er `pending`. En artist kan godkendes, selvom den har åbne rettelser |
| 3 Ret i SystemOne | Trin 2 er godkendt, og ingen artist er `pending`. Der er ingen ny godkendelse af artisterne. Åbne koordinatorrettelser står allerede på showene og fortsætter i opgaven "Ret i SystemOne". Godkendelsen kræver en bekræftelse, når der er nogen |
| 4 Send | Trin 3 er godkendt. Godkendes af "Send til agenter", som sætter `round_id` på de koordinatorgodkendte, ikke sendte ændringer. Er ingen artister klar, sættes trin 4 alligevel, og trin 5–6 er opfyldt med det samme (analyse L2) |
| 5 Tjek-up | Trin 4 er godkendt, og ingen ændring med `round_id` = runden mangler agentgodkendelse. Koordinatoren kan sende en tjekket artist videre før det (`round_artist`). Godkendelsen sender resten af de tjekkede artister videre |
| 6 Agentrettelser | Trin 5 er godkendt, trin 5's betingelse holder stadig, og ingen åben agentrettelse har `round_id` = runden. Godkendelse lukker runden med `done`. Listen i trin 6 kan bruges, så snart der er agentrettelser (BPMN parallelt, analyse M1) |

**Ajourført (C1)**: En import med 0 ændringer lukker den aktive runde med `up_to_date`, men kun når trin 2 ikke er godkendt, ingen ændringer afventer koordinatoren, ingen koordinatorrettelser er åbne, og ingen ændringer er koordinatorgodkendt uden at være sendt. Ellers sætter importen kun trin 1, hvis det mangler. Opfølgende runder og agenttrin fra tidligere runder tæller ikke med.

**Import efter trin 4**: Ændringerne afventer koordinatoren og indgår i næste aktive runde, som importen åbner, hvis ingen er åben.

**Uden ansvarlig koordinator (M8)**: Runden åbner alligevel med administratorerne som ansvarlige. Trin 4 får blockeren "Vælg ansvarlig koordinator".

### Afledte værdier

| Værdi | Beregning |
|-------|-----------|
| Frist for trin 1–4 | Senest af tirsdag kl. 16:00 i `week_start`-ugen og 1 arbejdsdag efter `opened_at` kl. 16:00 (`DEADLINE_HOUR`) |
| Frist for trin 5 | Per artist: ældste ikke-agentgodkendte `sent_to_agent_at` + 2 arbejdsdage kl. 16:00. På rundeniveau den tidligste (analyse L7) |
| Frist for trin 6 | Ældste åbne agentrettelse i runden + 1 arbejdsdag kl. 16:00 |
| Opgaver | Én opgave per åben runde (aktiv og opfølgende), tjek-up per artist og "Ret i SystemOne" for åbne rettelser, som ingen rundes aktive trin viser. Det gælder fx koordinatorrettelser lavet efter trin 3 eller uden runde (analyse C3) |

### Afvist agentrettelse (FR-019, analyse H3)

Showets felt sættes tilbage til `systemone_value`. Derefter:
- **Der findes en ikke-agentgodkendt ændring for showet** (feltets `changed`, eller `new`/`returned`, der absorberer feltet): den sættes til sendt med rettelsens `round_id`.
- **Ellers**: der indsættes en `changed`-række med showets seneste `import_id`, `old_value` = den rettede værdi og `new_value` = SystemOne-værdien. Den er koordinatorgodkendt og sendt med rettelsens `round_id`.

Feltet står derfor igen i agentens tjek-up, og trin 6 kan først godkendes, når den er godkendt igen.

### Mail til koordinatoren (FR-026, analyse M2)

Når agentens godkendelse gør artisten `checked` i runden, sendes efter commit én mail med de åbne agentrettelser for artisten i runden, der har `notified_at IS NULL`. `notified_at` sættes i samme transaktion. Er der ingen nye rettelser, sendes ingen mail.

## Udvidelse: Freelancere per show og artister sendt videre (migrationer `005_round_artists.sql`, `006_show_freelancers.sql`)

### `round_artist`

En tjekket artist, som koordinatoren har sendt videre i runden. Kun afsendelsen gemmes; "tjekket" afledes stadig af `show_change`. PK (`round_id`, `artist_id`), `released_at`, `released_by`.

Agenten kan rette sine shows (agentrettelse) i en åben tjek-up og efter sin godkendelse, så længe artisten ikke har en `round_artist` i runden. En rettelse efter godkendelsen mailes straks til koordinatoren.

### `show_freelancer`

Showets egen kopi af setuppets freelancere. Samme form, CHECK og kaskade som `setup_member`, så sletning af en freelancer (GDPR) fjerner alt.

| Hændelse | Showets freelancere |
|----------|---------------------|
| Import opretter showet | Kopieres fra setuppet |
| Showet skifter setup (import, agentrettelse eller rettelse udført i SystemOne) | Kopieres fra det nye setup, og låsen og den manuelle markering nulstilles |
| Artist-/freelancerimport | Uændret. Afvigelsen fra setuppet vises på showet og som `showsOutOfSync` på artisten |
| Manuel tilføjelse eller fjernelse på showet | Ændres, og showet markeres (`show.freelancers_edited_at/_by`, migration `007_show_freelancers_edited.sql`) |
| "Opdatér freelancere" per artist (kommende shows) | Kopieres fra setuppet, og låsen nulstilles. Manuelt ændrede shows og shows, der allerede er som setuppet, røres ikke |
| "Opdatér freelancere" per show | Kopieres fra setuppet, og låsen og den manuelle markering nulstilles (bekræftes, når showet er manuelt ændret) |
| "Send til agenter" | Showene med ændringer sendt i runden låses (`show.freelancers_locked_at/_by`). Listen ændres ikke |

## Udvidelse: Låst runde, manglende shows og shows uden for runden (migrationer `008_round_restart.sql`, `009_missing_shows.sql`, `010_send_excluded.sql`)

Efterdokumenteret 11.12 (spec, session 2026-12-11).

### `missing_show`

En melding om et show, som udtrækket mangler. Kun en anmodning: showet kommer ind med importen (constitution I).

| Kolonne | Type | Regler |
|---------|------|--------|
| `id` | `bigint` PK identity | |
| `artist_id` | `bigint` | NOT NULL FK → `artist(id)` ON DELETE CASCADE |
| `start_date` | `date` | NOT NULL |
| `venue`, `city`, `note` | `text` | NULL, ≤ 300, 200 og 500 |
| `created_by`, `created_at` | | Hvem og hvornår |
| `resolution` | `text` | NULL, `'import'` eller `'cancelled'` |
| `resolved_by`, `resolved_at` | | `CHECK ((resolution IS NULL) = (resolved_at IS NULL))` |

En import, der opretter et show for artisten på datoen, sætter `resolution = 'import'`.

### Nye kolonner på `show`

`send_excluded_at`, `send_excluded_by`: showet er taget ud af runden ved importen. `CHECK (send_excluded_by IS NULL OR send_excluded_at IS NOT NULL)`.

### Låst runde

Ingen ny kolonne: runden er låst, når trin 1 (`upload`) er godkendt. Importen har tre udfald under import-låsen: ingen låst runde (som før), `restart` (trin 1–3 og ikke-sendte godkendelser nulstilles) og `update` (kun med en åben melding; godkendelser beholdes, og en gennemgået runde går tilbage til trin 2).

### `security_event_type` (udvidet)

`round_restarted` (24), `missing_show_reported` (25), `missing_show_closed` (26), `show_send_excluded` (27), `show_send_included` (28).
