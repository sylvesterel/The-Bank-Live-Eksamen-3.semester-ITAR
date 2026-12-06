# Kontrakt: Shows

Kontrakten tilføjes `backend/openapi.yaml` ved implementering. Den fil er eneste kilde til både
validering og Swagger UI (001, research 2). Her står kun, hvad der skal ind.

Følgende gælder alle endpoints:
- Alle er under `/api`, kræver session og svarer `'4xx': $ref Error`.
- Alle request bodies har `additionalProperties: false`.
- Nye stier tilføjes `requireAuth`-listen i `app.js`, før validatoren.

## Endpoints

| Metode og sti | Adgang | Request | Svar | Krav |
|---------------|--------|---------|------|------|
| `POST /show-imports/preview` | Interne | Rå fil (csv/xlsx, ≤ 2 MB) | `ShowImportPreview` | FR-001–FR-012 |
| `POST /show-imports/apply?token=&matches=` | Interne | Rå fil. `token`: `^[0-9a-f]{64}$`. `matches`: `^(\d+:(\d+\|new))(,\d+:(\d+\|new))*$`, maxLength 4000 (valgfri) | `ShowImportSummary`. 409 ved ændret data | FR-006, FR-009 |
| `GET /shows?artistId=&freelancersEdited=` | Interne | `artistId` valgfri, pattern `^[1-9][0-9]{0,17}$`. `freelancersEdited=true` valgfri: kun manuelt ændrede | `ShowListItem[]` i dato- og tidsorden | US2, FR-034 |
| `GET /shows/{id}` | Interne | | `ShowDetail` | US2 |
| `GET /freelancers/{id}/shows` | Interne | | `ShowListItem[]` | US2-4 |
| `POST /show-changes/approve` | Interne | `oneOf`: `{ stage: 'coordinator', artistId: int, showIds: int[] }` (én artist ad gangen, kun de viste) eller `{ stage: 'agent', artistId: int, showIds?: int[] }` | `{ approved: int }`. 409, hvis artisten har åbne koordinatorrettelser (stage coordinator) | FR-015, FR-016 |
| `POST /shows/{id}/corrections` | Interne | `{ field: ShowFieldKey, value: string (maxLength 2000), checkup: boolean }` | `Correction` (201). 400, hvis værdien ikke kan parses. 409, hvis `checkup: true` og showet ikke er i en åben tjek-up | FR-018, FR-019 |
| `GET /corrections` | Interne | | Åbne `Correction[]`, hver med `show: { id, startDate, endDate, venue }` og `artist: { id, name }` | FR-020 |
| `POST /corrections/done` | Interne | `{ ids: int[] }` (min 1) | `{ done: int }` | FR-020, FR-021 |
| `POST /corrections/{id}/reject` | Interne | `{ reason: string 1–500 }` | 204 | FR-019 |
| `POST /agent-checkups/send` | Interne | (tom). Kræver en aktiv runde med trin 3 godkendt og en valgt koordinator (ellers 409 `ErrorWithBlockers`). Godkender trin 4, også når ingen artister er klar | `{ artists: [{ artistId, assigneeUserId, missingAgent: bool }] }`. 409 uden ansvarlig koordinator | FR-024, FR-025 |
| `GET /rounds/current` | Interne | | `{ active: Round \| null, followUp: Round[], latest: Round \| null }`. `active` er den åbne runde før trin 4, `followUp` er åbne runder på trin 5–6, og `latest` er den senest lukkede | FR-031, FR-032, FR-038 |
| `POST /rounds/{id}/steps/{step}/approve` | Interne | `step`: `review`, `corrections`, `checkups` eller `agentCorrections`. Body `{ confirm?: bool }`, påkrævet for `corrections`, når der er åbne koordinatorrettelser | 204. 409 `ErrorWithBlockers`, hvis betingelsen ikke er opfyldt, det forrige trin mangler, eller bekræftelsen mangler. 404, hvis runden ikke er åben | FR-032 |
| `POST /rounds/{id}/skip` | Interne | | 204. 409 efter trin 4 | FR-033 |
| `GET /rounds` | Interne | | `[{ id, weekStart, openedAt, outcome, closedAt, activeStep, sentAt }]`, nyeste først | FR-047 |
| `GET /rounds/{id}` | Interne | | `Round` (også lukkede, skrivebeskyttet). 404 hvis ukendt | FR-047 |
| `POST /rounds/{id}/artists/{artistId}/release` | Interne | | 204. 409 med blockers, hvis artisten ikke er `checked` i en åben, sendt runde | FR-049 |
| `POST /shows/{id}/freelancers/sync` | Interne | | `{ added, removed }` | FR-048 |
| `POST /artists/{id}/freelancers/sync` | Interne | | `{ shows }` (kommende shows opdateret; manuelt ændrede springes over) | FR-048, FR-054 |
| `POST /shows/{id}/freelancers` | Interne | `{ freelancerId: int, relation: Relation }` | `Member` (201). 400 for en ukendt eller deaktiveret freelancer, 409 hvis den allerede er på showet | FR-054 |
| `DELETE /shows/{id}/freelancers/{freelancerId}` | Interne | | 204. 404 hvis ikke på showet | FR-054 |
| `GET /tasks` | Interne | | `Task[]` (alle åbne, `mine: bool` per opgave) | FR-028–FR-032 |
| `GET /employee-options` | Interne | | `[{ id, name }]`: aktive medarbejdere til valg af agent og koordinator (`GET /employees` er kun for administratorer) | FR-023, FR-030 |
| `PUT /artists/{id}/agent` | Interne | `{ userId: int \| null }` | 204. 400 hvis ikke aktiv medarbejder | FR-023 |
| `GET /settings` | Interne | | `{ responsibleCoordinator: {id,name} \| null }` | FR-030 |
| `PUT /settings` | Administrator | `{ responsibleCoordinatorUserId: int \| null }` | 204 | FR-030 |

`GET /artists/{id}` udvides med `agent: {id, name, active} | null`, `showsOutOfSync` og `showsFreelancersEdited` (FR-048, FR-054). `ShowListItem` har `freelancersEdited`, og `ShowDetail` har `freelancersEditedAt` og `freelancersEditedBy`. I `POST /agent-checkups/send` er `assigneeUserId` `null` for artister uden agent (FR-025). Koordinatorens godkendelse giver ikke længere 409 for åbne rettelser (FR-015).

Interne må alt i tabellen undtagen `PUT /settings` (kun administratorer) og `POST /corrections/done` og `POST /corrections/{id}/reject` (kun den ansvarlige koordinator og administratorer, ellers 403, FR-020). Freelancere får 403 på alt. `permissions.test.js` udvides tabeldrevet med de nye rækker (SC-007).

## Skemaer (komponenter)

- **ShowFieldKey**: enum med værdierne fra `show_field` (data-model.md).
- **ShowListItem**: `id`, `artistId`, `artistName`, `setupName`, `systemoneName`, `startDate`, `endDate`, `timeText`, `venue`, `city`, `setupText`, `setLength`, `systemoneStatus`, `fee` (string), `presence`, `state` (`pending` \| `approved` \| `cancelled`), `badges` (`new` \| `changed` \| `missing` \| `returned`)[]. Desuden `notes`, `stage` og `changes: [{ id, kind, field, label, oldValue, newValue, step }]` (afventende, som i ShowDetail), så tourplanoverblikket kan vises fra én liste.
- **ShowDetail**: `ShowListItem` plus:
  - `notes`, `stage`, `breakeven` (string \| null), `currency`, `visibility`
  - `agent: {id,name} | null`
  - `members: [{ freelancerId, name, email, phone, relation, isActive }]`: showets egne freelancere (FR-048)
  - `freelancersLockedAt`, `freelancersLockedBy: {id,name} | null`, `freelancersDiff: { added: Member[], removed: Member[] }` i forhold til setuppet
  - `changes: [{ id, kind, field, label, oldValue, newValue, step: 'coordinator'|'ready'|'sent'|'checked' }]`: ændringer, der ikke er agentgodkendt, plus agentgodkendte i en åben runde, hvor artisten ikke er sendt videre (`checked`, med `agentApprovedAt`, `agentApprovedBy`). Showets status og mærker regnes uden `checked` (FR-050)
  - `corrections: Correction[]`
- Terminologi: UI-teksten for `resolution = done` er altid "Rettet i SystemOne". Trinnet `ready` betyder godkendt af koordinator, ikke sendt.
- Værdier i `Correction` (`systemoneValue`, `correctedValue`) og i ændringer (`oldValue`, `newValue`, `from`, `to`) er visningstekst fra `fields.js` `display()`, som feltets `parse()` accepterer igen (fx `20.04.2026`, `42.500`).
- **Correction**: `id`, `showId`, `field`, `label` (dansk, fra `fields.js`), `systemoneValue`, `correctedValue`, `createdBy: {id,name}`, `createdAt`, `kind: 'agent'|'coordinator'`, `roundId` (kun for agentrettelser), `applied` (bool: showet har den rettede værdi; false, når en import har flyttet SystemOne til en tredje værdi), `resolution` (`null` \| `done` \| `import` \| `rejected`), `rejectReason`.
- **Row** (en række i filen): `{ row, systemoneName, startDate, endDate, timeText, venue, city, fee }`. `row` er rækkenummeret, hvor overskriften er række 1.
- **ShowRef** (et eksisterende show): `{ id, systemoneName, startDate, endDate, timeText, venue, city, fee }`.
- **ShowImportPreview**:
  - `token`
  - `summary { new, changed, missing, returned, possible, newSetups }`
  - `changes`:
    - `new: Row[]`
    - `changed: [{ row, showId, show: ShowRef, fields: [{ field, label, from, to }] }]`. `label` er den danske label fra `fields.js`, og `from`/`to` er visningstekst.
    - `missing: ShowRef[]`, `returned: [{ row, show: ShowRef }]`, `newSetups: string[]`
  - `possible: [Row & { candidates: ShowRef[] }]`
  - `warnings: string[]` (FR-005, delvist udtræk)
  - `errors: [{ row, message }]`
- **ShowImportSummary**: `summary` som ovenfor og `upToDate: bool` (FR-032).
- **ErrorWithBlockers**: `{ error: { code: 'conflict', message, blockers: string[] } }` (danske tekster).
- **Round**:
  - `{ id, weekStart, openedAt, outcome: null|'done'|'up_to_date'|'skipped', closedAt, closedBy: {id,name}|null, assignee, next: string }`
  - `steps: [{ key: 'upload'|'review'|'corrections'|'send'|'checkups'|'agentCorrections', label, status: 'done'|'active'|'locked', approvedBy: {id,name}|null, approvedAt, canApprove: bool, blockers: string[], dueAt, overdue }]`. Trin 5 og 6 har den tidligste frist blandt artister og rettelser. `next` er en kort tekst om næste skridt.
  - `artists[].counts` følger artistens `state`:
    - `pending`: kun ændringer, der afventer koordinatoren.
    - `approved`: koordinatorgodkendte, ikke sendte ændringer.
    - `sent`, `checked` og `released`: ændringer sendt i runden.

    `corrections` er åbne koordinatorrettelser før afsendelse og rundens åbne agentrettelser efter.
  - `artists`: rundens artister, dvs. dem med ændringer, der afventer koordinatoren, eller med ændringer sendt i runden. Status efter data-model.md. `[{ artistId, name, state: 'pending'|'approved'|'sent'|'checked'|'released', counts: { new, changed, missing, returned, corrections }, agent: {id,name}|null, checkupDueAt, checkupOverdue, releasedAt, releasedBy: {id,name}|null }]`
- **Task**:
  - `type`: `round` \| `corrections` \| `checkup`. `round` har `round: { id, activeStep, followUp: bool }` og linker til `/runde`. `corrections` findes kun for rettelser, som ingen rundes aktive trin viser
  - `assignee: { kind: 'user', id, name } | { kind: 'role', role: 'admin', name: 'Administratorer' }` (aldrig null, constitution I), `dueAt`, `overdue`, `mine`
  - `artist?: {id,name}` og `missingAgent?: bool` for checkup
  - `overdueCheckups?: [{artistId, artistName, dueAt}]` for `round`
  - `counts: { changes?, corrections? }`

## Frontend-routes (UI-kontrakt)

| Route | Adgang | Indhold |
|-------|--------|---------|
| `/shows` | Interne | Lang liste, kun artistfilter (US2) |
| `/shows/import` | Interne | Upload → forhåndsvisning med mulige match → OK (US1) |
| `/shows/:id` | Interne | Detalje: data, setup, agent, freelancere, ændringer, rettelser |
| `/freelancere/:id` | Interne | Freelancer med setups og shows (US2) |
| `/` (Overblik) | Interne | Den åbne rundes pipeline, trin med hvem og hvornår, status per artist og næste skridt (FR-038) |
| `/runde` | Interne | Den aktive runde og opfølgende runder (vælges i toppen). Ugens runde: pipeline øverst og det aktive trins arbejdsflade nedenunder (gennemgang, ret, send, tjek-up-status, agentrettelser) |
| `/opgaver` | Interne | Én liste med fanerne Mine og Alle, én "Fortsæt"-handling per opgave |
| `/opgaver/godkend` | Interne | Erstattet af `/runde` (trin 2–3 og 6). Routen omdirigerer dertil |
| `/opgaver/ret` | Interne | Rettelser, som ingen rundes aktive trin viser (opgaven `corrections`) |
| `/opgaver/tjek-up/:artistId` | Interne | Agentens tourplanoverblik, godkend show/alle, ret felter |
| `/indstillinger` | Administrator | Vælg ansvarlig koordinator |
| `/artister/:id` | Interne | Udvidet med valg af agent |
