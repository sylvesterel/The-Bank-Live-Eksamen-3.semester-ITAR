# Kontrakt: Overblik, spring runden over, historik og meget data

Kontrakten tilføjes `backend/openapi.yaml`, som er eneste kilde til validering. Her står kun, hvad der ændres.

## Fælles for lister med sider

- Query: `limit` (1–200, standard 50) og `offset` (≥ 0, standard 0). Komponenterne `Limit` og `Offset` under `components/parameters`, så de defineres ét sted.
- Svar: `{ items: T[], total: int }` (`total` er antal i alt med filtrene, uden `limit`/`offset`).
- `q` er fritekst, 1–100 tegn, med `allowReserved`, så et mellemrum sendt som `+` virker; der søges med `ILIKE` på parametriserede værdier (`%` og `_` escapes).

## Ændrede endpoints

| Metode og sti | Request | Svar | Krav |
|---------------|---------|------|------|
| `GET /shows` | `artistId?`, `freelancersEdited?`, `pending?` (`true`: kun shows med en åben ændring; gennemgang og tjek-up), `period?` (`coming` standard \| `past` \| `all`), `q?`, `limit`, `offset` | `{ items: ShowListItem[], total }`. `coming`/`all` i datoorden, `past` nyeste først | FR-008, FR-009 |
| `GET /freelancers` | `q?`, `status?` (`active` \| `inactive` \| `all` standard), `limit`, `offset` | `{ items: Freelancer[], total }` i navneorden | FR-008, FR-010, FR-011 |
| `GET /freelancers/{id}` (ny) | | `Freelancer`. 404 for en ukendt | FR-010 |
| `GET /freelancers/{id}/shows` | `period?` (`coming` standard \| `past` \| `all`), `limit`, `offset` | `{ items: FreelancerShow[], total }` | FR-008 |
| `GET /rounds` | `limit`, `offset` | `{ items: RoundListItem[], total }`. `RoundListItem` får `note` (begrundelse eller null) | FR-005 |
| `GET /rounds/{id}` | | `Round` + `note` + `history` (nedenfor). `/rounds/current` får ikke `history` | FR-004 |
| `POST /rounds/{id}/skip` | `{ reason?: string (1–500) }` | 204. 404 for en lukket eller ukendt runde. Gælder nu på ethvert trin | FR-001, FR-002 |
| `GET /staffing/shows` (ny) | `mine?` (boolean), `artistId?`, `answers?` (`declined` \| `missing` \| `unsent` \| `accepted`), `from?`, `to?` (`YYYY-MM-DD`, `from` standard i dag), `q?`, `limit`, `offset` | `{ items: StaffingOverviewShow[], total }` i datoorden | FR-006 |
| `GET /artists` | | Uændret. Siden søger i browseren, fordi listen er lille | FR-013 |

`GET /staffing` (per artist) beholder sin form, men må ikke længere hente alle freelanceres fulde data; den henter kun det, tallene kræver.

## Skemaer

- **RoundHistory**: `timeline: TimelineEntry[]` (ældste først), `totals: { artists: int, changes: { new, changed, missing, returned }, agentCorrections: int, checkupsOverdue: int }`, `shows: RoundShow[]`.
- **TimelineEntry**: `at` (date-time), `by: UserRef | null`, `kind` (`opened` \| `step` \| `released` \| `production` \| `closed`), `step?` (trinnøgle), `artist?: { id, name }`, `outcome?`, `note?`.
- **RoundShow**: `id`, `artistId`, `startDate`, `endDate`, `timeText`, `venue`, `city`, `cancelled` (boolean), `state` (bemandingsstatus eller null, hvis showet ikke er sendt til produktion), `answers: { unsent, awaiting, accepted, declined, assumed }` (aktive freelancere, aktuelle svar).
- **StaffingOverviewShow**: `id`, `artistId`, `artistName`, `setupName`, `startDate`, `endDate`, `timeText`, `venue`, `city`, `productionAt` (null før produktion), `state` (som `StaffingShow.state`, eller null før produktion), `production: UserRef | null`, `members: [{ freelancerId, name, relation, isActive, state, dueAt, reason, answeredAt }]` (uden mail og telefon, constitution III).

Alle interne (`requireInternal`). `permissions.test.js` får rækker for `GET /staffing/shows` og `GET /freelancers/{id}`.
