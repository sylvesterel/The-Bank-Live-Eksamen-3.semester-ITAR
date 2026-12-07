# Data model: Bemanding

Migration `backend/migrations/011_staffing.sql`. Ingen eksisterende data ændres.

## Ændrede tabeller

### artist

| Kolonne | Type | Regel |
|---------|------|-------|
| `production_user_id` | `bigint NULL` → `employee(user_id)` `ON DELETE SET NULL` | FR-001. En deaktiveret regnes som ingen (læses med `is_active`) |

### show

| Kolonne | Type | Regel |
|---------|------|-------|
| `production_at` | `timestamptz NULL` | Seneste overdragelse til produktionen (FR-002) |
| `staffing_approved_at` | `timestamptz NULL` | `CHECK (staffing_approved_at IS NULL OR production_at IS NOT NULL)` |
| `staffing_approved_by` | `bigint NULL` → `app_user` `ON DELETE SET NULL` | Kun sammen med `staffing_approved_at` |

Delvist indeks på `production_at`, så opgaverne kun læser shows i produktionen.

### show_freelancer

| Kolonne | Type | Regel |
|---------|------|-------|
| `requested_at` | `timestamptz NULL` | Sidst spurgt i en mail (FR-007). Kun disse shows ser freelanceren (FR-009) |

## Ny tabel: show_answer

| Kolonne | Type | Regel |
|---------|------|-------|
| `show_id` | `bigint` → `show` `ON DELETE CASCADE` | PK sammen med freelanceren |
| `freelancer_user_id` | `bigint` → `freelancer(user_id)` `ON DELETE CASCADE` | GDPR (FR-018) |
| `answer` | `text` | `accepted` eller `declined` |
| `reason` | `text NULL` | 1–500 tegn. `CHECK ((answer = 'declined') = (reason IS NOT NULL))` |
| `answered_at` | `timestamptz` | Sidste svar. Et nyt svar overskriver rækken |
| `seen_at`, `seen_by` | `timestamptz NULL`, `bigint NULL` | "Set" (FR-019). Kun for `declined`. Nulstilles ved et nyt svar |

Indeks på `freelancer_user_id` (freelancerens side).

## Ny tabel: show_removal (analyse C1)

Migration `backend/migrations/012_show_removals.sql`.

| Kolonne | Type | Regel |
|---------|------|-------|
| `show_id` | `bigint` → `show` `ON DELETE CASCADE` | PK sammen med freelanceren |
| `freelancer_user_id` | `bigint` → `freelancer(user_id)` `ON DELETE CASCADE` | GDPR (FR-018) |
| `removed_at` | `timestamptz` | Seneste fjernelse |
| `notified_at` | `timestamptz NULL` | Sat af "Send mail" (FR-020). En ny fjernelse nulstiller den |

Kun spurgte freelancere (`requested_at IS NOT NULL`) gemmes. En række med `notified_at IS NULL` slettes, når freelanceren tilføjes showet igen.

## Udvidelse: trin 7 og "Ikke løst"

Migration `backend/migrations/013_round_production.sql`.

| Tabel | Kolonne | Regel |
|-------|---------|-------|
| `review_round` | `agent_corrections_done_at/by` | Trin 6. `closed_at/by` er nu trin 7 eller en anden lukning. Eksisterende afsluttede runder får trin 6 = lukningen |
| `review_round` | `outcome` | + `unresolved`, kun for en sendt runde (FR-023) |
| `round_artist` | `production_at/by` | Sendt til produktion (FR-021). Eksisterende rækker får `released_at`, fordi "send videre" var overdragelsen før 003 (3) |

**Artistens tilstand i en sendt runde** (`stateOf`): `sent` (ændringer venter på agenten) → `checked` → `corrections` (sendt videre, åbne agentrettelser i runden) eller `ready` → `production`. I en aktiv runde før afsendelse står en artist med ikke-sendte ændringer som `pending` eller `approved`, også når den har flyttede, tjekkede ændringer.

## Udvidelse: svar registreret af en medarbejder og svar-link

| Migration | Tabel | Kolonne | Regel |
|-----------|-------|---------|-------|
| `014_answer_on_behalf.sql` | `show_answer` | `answered_by` | Medarbejderen, der registrerede "Kan" (FR-027); NULL, når freelanceren selv svarede |
| `015_answer_links.sql` | `answer_link` | `token_hash` (unik), `freelancer_user_id`, `expires_at`, `used_at` | FR-028. Kaskaderer med freelanceren (GDPR) |
| `015_answer_links.sql` | `answer_link_show` | `link_id`, `show_id` | Linkets shows: alt ubesvaret, da det blev lavet; kaskaderer med linket og showet |
| `016_answer_link_replaced.sql` | `answer_link` | `replaced_at` | Sat, når et nyere link til samme freelancer laves |

## Afledte værdier

**Show skal bemandes** (FR-003): `production_at IS NOT NULL AND presence <> 'cancelled' AND start_date >= i dag`.

**Showets status** (FR-004):

| Status | Betingelse |
|--------|------------|
| `approve` | `staffing_approved_at IS NULL` |
| `send` | godkendt, og en aktiv freelancer er "Ikke sendt", eller en fjernelse venter |
| `sent` | ellers |

**Freelancerens tilstand på et show** (`memberState`, FR-011, FR-012):

| Tilstand | Betingelse |
|----------|------------|
| `unsent` | `requested_at IS NULL OR requested_at < production_at` |
| `accepted` / `declined` | svar med `answered_at >= requested_at` |
| `assumed` | intet gældende svar, og fristen `dueAfter(requested_at, 3)` er passeret |
| `awaiting` | ellers |

## Hændelser (security_event_type)

| id | key | FR |
|----|-----|----|
| 29 | `artist_production_changed` | FR-001 |
| 30 | `staffing_approved` | FR-005 |
| 31 | `freelancers_requested` | FR-007 |
| 32 | `show_answered` | FR-010 |
| 33 | `declines_seen` | FR-019 |
