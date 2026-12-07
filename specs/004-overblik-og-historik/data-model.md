# Data Model: Overblik, spring runden over, historik og meget data

## Migration `017_round_skip_history.sql`

```sql
-- FR-001: a round can be skipped at any step, also after sending
ALTER TABLE review_round DROP CONSTRAINT review_round_check6;

ALTER TABLE review_round
  -- The reason given when skipping (FR-001)
  ADD COLUMN closed_note text NULL CHECK (char_length(closed_note) BETWEEN 1 AND 500),
  ADD CHECK (closed_note IS NULL OR outcome = 'skipped'),
  -- When what was left moved into an active round (FR-002); NULL on a skipped round still waiting for one
  ADD COLUMN carried_at timestamptz NULL,
  -- FR-003: the round's artists (rounds.artists rows) and open agent corrections as they were at closing
  ADD COLUMN summary jsonb NULL,
  ADD CHECK (summary IS NULL OR outcome IS NOT NULL);

-- Rounds closed before this had nothing left to carry
UPDATE review_round SET carried_at = closed_at WHERE outcome IS NOT NULL;
```

Ingen nye hændelsestyper: `round_skipped` (20) og `round_unresolved` (35) findes.

### Øjebliksbilledet (`summary`)

`{ "artists": [...], "agentCorrections": { "count": int, "oldestCreatedAt": iso|null } }`, hvor `artists` er rækkerne fra `rounds.artists` (rå tal, ikke den evaluerede visning) plus `showIds` per artist. Visningen af en lukket runde kører samme `evaluate` på øjebliksbilledet, så reglerne stadig kun står ét sted. Tidsstempler (`oldestSentAt`, `releasedAt`, `productionAt`) læses tilbage som `Date`.

### "Ufærdige" runder

En runde har rester, der skal flyttes ind i den aktive runde, når den ikke er den aktive, og:

- den er åben, sendt og fra en tidligere uge (003 FR-023, lukkes som `unresolved`), eller
- den er `skipped` og `carried_at IS NULL` (FR-002).

`carryOver` sætter `carried_at` på den gamle runde i samme transaktion.

## Migration `018_list_indexes.sql`

```sql
CREATE INDEX ON show_change (round_id) WHERE round_id IS NOT NULL;
CREATE INDEX ON show_change (show_id);
CREATE INDEX ON correction (round_id) WHERE resolution IS NULL;
CREATE INDEX ON correction (show_id);
CREATE INDEX ON setup (artist_id);
CREATE INDEX ON review_round (opened_at DESC, id DESC);
```

Agenten bag T020 tjekker de eksisterende indekser og udelader dem, der allerede findes (fx en primærnøgle med samme første kolonne).

## Migration `019_round_artist_moved.sql`

`round_artist.moved_from` (runden, en videresendt artist er flyttet fra). Den nye rundes tidslinje gentager ikke "sendt videre" for en flyttet artist; den gamle rundes historik fortæller det (analyse L3).

## Regler fundet i analysen

- **Stille runde**: En import lukker kun en runde som `up_to_date`, når den heller ikke selv rummer flyttede rester (ændringer, `round_artist` eller agentrettelser med dens `round_id`), så resterne aldrig lukkes med den (analyse K1).
- **Afvist agentrettelse i en lukket runde**: Ændringen bliver godkendt og ikke sendt, så næste runde sender den (analyse M2).

## Afledte værdier

- **Svar-filter** (FR-006) i SQL med `staffingRules.js`: `declined` og `accepted` = gyldigt svar (`ANSWERED AND ASKED`) med den værdi; `missing` = spurgt (`ASKED`) uden gyldigt svar (afventer eller ledig, fordi fristen kun kan beregnes i `memberState`); `unsent` = `UNSENT`. Kun aktive freelancere tæller.
- **Tidslinje** (FR-004) udledes af rundens kolonner (`opened_at/by`, `*_done_at/by`, `closed_at/by/outcome/closed_note`) og artisternes `releasedAt/By` og `productionAt/By` fra visningen. Ingen hændelsestabel.
