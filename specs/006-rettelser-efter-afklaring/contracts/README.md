# Kontrakt: Rettelser efter afklaringsmøde

Kontrakten står i `backend/openapi.yaml`, som er eneste kilde til validering. Her står kun, hvad der ændres.

| Metode og sti | Request | Svar | Krav |
|---------------|---------|------|------|
| `GET /shows` | Nye valgfri `from` og `to` (date), som indsnævrer `period` | Hvert show har `tags: Tag[]` i stedet for `badges` | FR-003, FR-005 |
| `GET /shows/{id}` | | `tags: Tag[]` i stedet for `badges` | FR-005 |
| `GET /freelancers/{id}/shows` | | Showets interne `tags: Tag[]` i stedet for `badges` (som `GET /shows`) | FR-005 |
| `GET /my/shows`, `GET /answer-links/{token}` | | Hvert show har `tags: Tag[]`: det, der er nyt for freelanceren siden sidst | FR-005 |
| `GET /staffing/shows` | `q` finder også navnet på en aktiv freelancer på showet | Hver freelancer har `alsoOn: string[]` | FR-008 |
| `GET /artists/{id}/staffing` | | Hver freelancer har `alsoOn: string[]` | FR-008 |
| `GET /missing-shows` | Ny valgfri `artistId` | Uændret | FR-007 |
| `POST /missing-shows` | Uændret | 403 for andre end ansvarlig koordinator, administratorer og artistens aktive agent | FR-006 |

`Tag` er `{ key: 'new' \| 'day' \| 'timeConfirmed' \| 'time' \| 'changed' \| 'missing' \| 'returned', label: string }`.

Mails til freelancere viser alle showets mærker i stedet for "Ny" eller "Ændret" (research §3).

`POST /show-imports/preview`: hvert punkt i `changes` har `tags`, og `changed` og `returned` har `startDate`, den dato showet får (review efter implementering).
