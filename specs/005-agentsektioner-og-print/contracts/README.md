# Kontrakt: Afsendelse per agent, print af tourplan og overtag tjek-up

Kontrakten står i `backend/openapi.yaml`, som er eneste kilde til validering. Her står kun, hvad der ændres.

| Metode og sti | Request | Svar | Krav |
|---------------|---------|------|------|
| `POST /agent-checkups/send` | Valgfri body `{ agentId: int \| null }`. Uden body sendes alle klare artister | Uændret `{ artists }`. 409, hvis trin 4 ikke kan godkendes, eller hvis sektionen ingen klare artister har | FR-002–FR-004 |
| `POST /agent-checkups/{artistId}/take-over` (ny) | | 204. 403 for andre end ansvarlig koordinator og administratorer. 409 uden åben tjek-up | FR-006 |
| `GET /rounds/current`, `GET /rounds/{id}` | | Hver artist får `ready` (boolean: klar til agenten) og `checkupBy` (`UserRef \| null`) | FR-001, FR-007 |
| `GET /tasks` | | En overtaget tjek-up har den, der overtog, som `assignee` og `missingAgent: false` | FR-007 |

Printet bruger det eksisterende `GET /shows?artistId=&period=coming&limit=200` og `GET /artists/{id}`.
