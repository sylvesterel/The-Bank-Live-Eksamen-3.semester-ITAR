# Kontrakt: Bemanding

Kontrakten tilføjes `backend/openapi.yaml`. Den fil er eneste kilde til validering og Swagger UI (001, research 2). Her står kun, hvad der skal ind.

Følgende gælder alle endpoints:
- Alle er under `/api`, kræver session og svarer `'4xx': $ref Error`.
- Alle request bodies har `additionalProperties: false`.
- `/api/my` tilføjes `requireAuth`-listen i `app.js`, før validatoren.

## Endpoints

| Metode og sti | Adgang | Request | Svar | Krav |
|---------------|--------|---------|------|------|
| `PUT /artists/{id}/production` | Interne | `{ userId: int \| null }` | 204. 400, hvis ikke en aktiv medarbejder. 404 for en ukendt artist | FR-001 |
| `GET /artists/{id}/staffing` | Interne | | `Staffing` | FR-004, FR-014, FR-019 |
| `POST /artists/{id}/staffing/approve` | Interne | `{ showIds: int[] }` (1–500) | `{ approved: int }`. 409, hvis et af showene ikke skal bemandes for artisten. Allerede godkendte tæller ikke | FR-005 |
| `POST /artists/{id}/staffing/send` | Interne | `{ message?: string }` (højst 2000) | `{ freelancers: int, shows: int, removed: int }`. 409, hvis ingen skal spørges og ingen fjernelse venter | FR-007, FR-020 |
| `POST /artists/{id}/staffing/declines/seen` | Interne | `{ declines: [{ showId, freelancerId, answeredAt }] }` (1–500) | `{ seen: int }`. Kun afvisninger med det viste tidspunkt (analyse H1) | FR-019 |
| `GET /my/shows` | Freelancer | | `MyShow[]` i datoorden | FR-009 |
| `POST /my/answers` | Freelancer | `{ showIds: int[] (1–500), answer: 'accepted' \| 'declined', reason?: string (1–500) }` | `{ answered: int }`. 400 uden begrundelse ved `declined`. 404, hvis et af showene ikke er freelancerens, ikke er spurgt eller er aflyst | FR-010, FR-013 |

| `POST /rounds/{id}/artists/{artistId}/production` | Interne | `{ confirm?: boolean }` | 204. 409 med blockers, hvis artisten ikke er sendt videre, er sendt til produktion, eller har åbne agentrettelser uden `confirm` | FR-021 |
| `POST /rounds/{id}/steps/production/approve` | Interne | `{}` | 204. Sender alle tjekkede artister videre og til produktion og lukker runden | FR-021 |
| `PUT /shows/{id}/freelancers/{freelancerId}` | Interne | `{ freelancerId: int, relation: Relation }` | `Member`. 400 for en ukendt eller deaktiveret ny freelancer, 404 hvis den gamle ikke er på showet, 409 hvis den nye allerede er det | FR-025 |

| `POST /shows/{id}/freelancers/{freelancerId}/accept` | Interne | | 204. 404, hvis freelanceren ikke er på showet | FR-027 |
| `GET /answer-links/{token}` | Offentlig (token) | `token`: `^[A-Za-z0-9_-]{43}$` | `{ name, expiresAt, shows: MyShow[] }`. 404 ukendt, 410 brugt eller udløbet | FR-028 |
| `POST /answer-links/{token}/answers` | Offentlig (token) | `{ accepted: int[], declined: int[], reason?: string }` | `{ answered }`. 400 uden valg, med samme show to gange eller afvisning uden begrundelse. 404 for et show uden for mailen. 410 brugt eller udløbet | FR-028 |

Interne får 403 på `/my/*`. Freelancere får 403 på resten. `permissions.test.js` udvides tabeldrevet med de nye rækker (SC-005).

## Skemaer (komponenter)

- **Staffing**: `artist: { id, name, production: UserRef }`, `shows: StaffingShow[]`, `declines: Decline[]` (afvisninger, der ikke er set).
- **StaffingShow**: `id`, `startDate`, `endDate`, `timeText`, `venue`, `city`, `setupName`, `state` (`approve` \| `send` \| `sent`), `approvedAt`, `approvedBy: UserRef`, `members: StaffingMember[]`, `formerDeclines: [{ freelancerId, name, reason, answeredAt }]` (afvisninger fra freelancere, der ikke længere er på showet), `removals: [{ freelancerId, name, removedAt }]` (fjernelser, der venter på "Send mail", FR-020).
- **StaffingMember**: `freelancerId`, `name`, `relation`, `isActive`, `state` (`unsent` \| `awaiting` \| `accepted` \| `declined` \| `assumed`), `requestedAt`, `dueAt`, `reason`, `answeredAt`.
- **Decline**: `showId`, `freelancerId`, `name`, `startDate`, `endDate`, `venue`, `city`, `reason`, `answeredAt`.
- **MyShow**: `id`, `artist: { id, name }`, `setupName`, `startDate`, `endDate`, `timeText`, `venue`, `city`, `setLength`, `stage`, `notes`, `relation`, `cancelled`, `state` (`awaiting` \| `accepted` \| `declined` \| `assumed`), `reason`, `answeredAt`, `dueAt`. Aldrig honorar eller breakeven.

Udvidelser:
- `ArtistDetail` får `production: { id, name, active } | null`.
- `Task.type` får `staffing` og `declines`. Begge har `artist`. `staffing` har `missingProduction`. `counts` får `shows` og `declines`.
- `GET /freelancers/{id}/shows` får `answer: { answer, reason, answeredAt } | null` per show og tager shows med et svar med, også når freelanceren er fjernet fra showet (FR-014).

Udvidelser (Session 2026-12-06 (3)):
- `Round.steps` har syv trin; `RoundStepKey` får `production`, og `outcome` får `unresolved`.
- `Round.artists[].state` er `pending` \| `approved` \| `sent` \| `checked` \| `corrections` \| `ready` \| `production` og har `production: UserRef` (artistens produktionsansvarlige), `productionAt` og `productionBy`.
- `StaffingShow` får `setLength`, `stage`, `notes`, `setupText` og `systemoneStatus`.
