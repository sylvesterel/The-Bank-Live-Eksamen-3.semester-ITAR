# Implementation Plan: Bemanding (produktionsansvarlig og freelancernes svar)

**Branch**: `003-bemanding` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-bemanding/spec.md`

## Summary

Når koordinatoren sender en artist videre i ugens runde (002, trin 5), får artistens shows fra runden `production_at`. Artistens produktionsansvarlige (ny kolonne på `artist`, som agenten) godkender freelancerne per show eller alle, ændrer dem med 002's værktøjer (per show og per setup) og trykker "Send mail". Hver freelancer får én mail per artist. Freelanceren svarer "Kan" eller "Kan ikke" (med begrundelse) på "Mine shows", også for mange shows på én gang. Afvisninger samles i én mail per artist til den produktionsansvarlige og bliver til en notifikation per artist i Opgaver, som lukkes med "Set".

- **Status beregnes**: Kun tidsstempler gemmes (`production_at`, `staffing_approved_at`, `requested_at`, `answered_at`, `seen_at`). Status og opgaver udledes som i 002 (research §2).
- **Svar i egen tabel** (`show_answer`), så afvisninger overlever, at freelanceren fjernes fra showet (research §3).
- **Afgrænsning**: Ingen nye dependencies, ingen scheduler, ingen påmindelser og intet honorar til freelancere.

## Udvidelse 2026-12-06 (2): Rettelser fra analyse

`/speckit-analyze` fandt seks fund (spec.md, Session 2026-12-06 (2)). Rettelserne:

- **C1**: Ny tabel `show_removal` (migration `012_show_removals.sql`, data-model.md). Begge veje, en spurgt freelancer kan forlade et show (`showFreelancers.remove` og `copyFromSetup`), gemmer fjernelsen i samme statement som sletningen. "Send mail" sender nye shows og fjernelser i én mail per freelancer. En fjernelse, der venter, gør showet "Klar til afsendelse" og holder opgaven åben. Tilføjes freelanceren igen, slettes fjernelsen (research §8).
- **H1**: `POST .../declines/seen` tager `answeredAt` per afvisning og rammer kun en afvisning med det tidspunkt (inden for 1 ms, fordi JSON kun har millisekunder).
- **H2**: Setuppets freelancere og artistens masseopdatering flyttes fra `ArtistPage.jsx` til komponenterne `SetupMembers.jsx` og `OutOfSync.jsx`, som både artistsiden og bemandingssiden bruger.
- **M1**: `AddShowFreelancer` henter freelancerlisten i den åbne formular, ikke ved hvert show.
- **M2**: To tests i `staffing.test.js`.

## Udvidelse 2026-12-06 (3): Trin 7, artister én ad gangen og "Ikke løst"

- **Trin 7** (FR-021): `STEPS` i `backend/src/rounds/conditions.js` får `production`. Trin 6 får egne kolonner (`agent_corrections_done_at/by`), og trin 7 lukker runden (migration `013_round_production.sql`). `round_artist` får `production_at/by`. Artistens tilstand beregnes stadig ét sted (`stateOf`); `released` deles i `corrections` og `ready`, og `production` kommer til.
- **Overdragelsen flyttes** fra "send videre" til "send til produktion": én hjælper i `rounds.service` (`toProduction`) bruges af både den enkelte artist og trin 7, som `release` gør for trin 5.
- **"Ikke løst"** (FR-023): `rounds.carryOver` flytter en gammel, sendt runde ind i den aktive runde i fire `UPDATE`s og lukker den som `unresolved`. Det køres under import-låsen, når en runde åbner (import), og ved hvert opslag af runderne, så en mandag uden import også samler op. Det er idempotent, fordi kun åbne runder fra tidligere uger flyttes. "Send til agenter" sletter `round_artist` for artister, der sendes igen, så de sendes videre igen.
- **Overblik** (FR-022) tæller artisternes tilstande fra `GET /rounds/current`; ingen ny kontrakt.
- **Bemanding** (FR-024): `staffing.shows` får showets øvrige felter; brødkrummen kommer fra linkets `state`.
- **Skift** (FR-025): `PUT /shows/{id}/freelancers/{freelancerId}` er `remove` og `add` i én transaktion, så fjernelsen gemmes som i FR-020. Frontend genbruger formularen fra "Tilføj freelancer".

## Udvidelse 2026-12-06 (4): Skift, "Kan" for freelanceren og svar-link

- **"Kan" registreret af en medarbejder** (FR-027): `answers.acceptFor` sætter `requested_at`, hvis freelanceren ikke er spurgt, og gemmer svaret med `answered_by`. "Skift" kalder den for den nye freelancer i samme transaktion.
- **Svar-link** (FR-028, research §6): `answerLinks.service` laver tokenet i "Send mail"-transaktionen og registrerer svaret med samme `register` som "Mine shows", så afvisningsmails og validering er ét sted. Ruten er offentlig og rate-limited i `app.js`.
- **Fejlen i "Skift"**: rodårsagen var udviklingsserverens watch, ikke koden; `package.json` overvåger nu også `openapi.yaml`.

## Technical Context

**Language/Version**: Node.js 26 (ES modules), React 19 + Vite

**Primary Dependencies**: Express 5, express-openapi-validator, pg, nodemailer (alle eksisterende)

**Storage**: PostgreSQL 18, migration `011_staffing.sql`

**Testing**: `node:test` mod rigtig PostgreSQL og Mailpit (`make test`)

**Target Platform**: Docker Compose lokalt, Linux-container i drift

**Project Type**: Web (frontend + backend + database)

**Performance Goals**: Bemandingssiden for én artist med 50 shows og 10 freelancere per show under 1 sekund

**Constraints**: Freelancere ser aldrig honorar. Mails sendes efter commit

**Scale/Scope**: 40 artister, ca. 1000 kommende shows, 500 freelancere

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princip | Hvordan planen overholder det |
|---------|-------------------------------|
| I. Mennesket bevares | Intet sendes til freelancere uden den produktionsansvarliges godkendelse og "Send mail", og mailen kan have en personlig tekst (FR-005, FR-007) |
| I. Synlighed og honorar | Freelanceren ser kun shows, freelanceren er spurgt til og stadig er på. `MyShow` har ingen honorarfelter (FR-009) |
| I. Processen må ikke hænge | Bemanding og afvisninger er opgaver med ansvarlig og frist. Uden produktionsansvarlig går de til koordinatoren eller administratorerne (FR-015, FR-019). Freelancere uden svar regnes som ledige efter fristen (FR-011) |
| I. Freelancere uden konto | Login med 001's kode. Linket bærer ingen token (research §6) |
| II. Genbrug | Runde, opgavemodel, `dueAfter`, `sendMail`, showets freelancerliste og 002's redigering af setup og show genbruges. Overdragelsen ligger ét sted i `rounds.service` |
| III. Sikkerhed | Skemaer i `openapi.yaml`, parametriserede queries, `requireInternal` og ny `requireFreelancer`. Freelanceren identificeres altid ud fra sessionen, aldrig ud fra input |
| III. GDPR | `show_answer` kaskaderer med freelanceren |
| IV. Små filer | Ny mappe `backend/src/staffing/` med route, service og ren `memberState`. Ingen fil over ca. 200 linjer |
| VI. Test | Én integrationstest for hele flowet og permission-rækker |

Ingen overtrædelser.

## Project Structure

### Documentation (this feature)

```text
specs/003-bemanding/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/README.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── migrations/011_staffing.sql
├── migrations/012_show_removals.sql
├── migrations/013_round_production.sql
├── openapi.yaml                      # nye stier og skemaer
└── src/
    ├── artists/production.route.js   # PUT /artists/:id/production
    ├── artists/production.service.js
    ├── http/authorize.js             # + requireFreelancer
    ├── mail/sendMail.js              # + cc, replyTo
    ├── mail/staffingRequestMail.js
    ├── mail/declinesMail.js
    ├── mail/showLine.js              # én showlinje i begge mails
    ├── repositories/staffing.js      # overdragelse, godkendelse, afsendelse, set og opgaver
    ├── repositories/answers.js       # freelancerens shows og svar
    ├── repositories/showFreelancers.js  # copyFromSetup bevarer requested_at
    ├── rounds/rounds.service.js      # send videre → staffing.release
    ├── staffing/memberState.js       # ren: tilstand og frist
    ├── staffing/staffing.route.js    # interne
    ├── staffing/staffing.service.js
    ├── staffing/answers.route.js     # freelancere (/my)
    ├── staffing/answers.service.js
    └── tasks/derived.js              # + staffing, declines
backend/test/staffing.test.js

frontend/src/
├── pages/StaffingPage.jsx            # /bemanding/:artistId
├── pages/MyShowsPage.jsx             # freelancerens liste og svar
├── pages/ArtistEditPage.jsx          # + produktionsansvarlig
├── pages/FreelancerPage.jsx          # + svar og afvisninger
├── pages/TasksPage.jsx               # + opgavetyper
├── auth/RequireUser.jsx, pages/LoginPage.jsx  # login fører tilbage til mailens link
├── components/SetupMembers.jsx       # setuppets freelancere (artistside og bemanding)
├── components/OutOfSync.jsx          # artistens masseopdatering (artistside og bemanding)
├── components/StaffingShow.jsx
└── components/AnswerState.jsx        # svarets tilstand, ét sted
```

**Structure Decision**: Samme tre lag som 001–002. Bemanding får sin egen mappe, fordi den hverken er runde eller show.

## Complexity Tracking

Ingen.
