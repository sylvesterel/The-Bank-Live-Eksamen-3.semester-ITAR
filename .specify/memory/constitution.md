<!--
Sync Impact Report
- Version: 1.1.0 → 1.2.0 (MINOR: commit-regler i Udviklingsworkflow — små commits,
  co-authors Nola + Johanne, ingen AI-co-author, agenter pusher aldrig)
- Earlier: 1.0.0 → 1.1.0 (MINOR: udvidet vejledning)
- Modified principles: I (abstraktion præciseret), II (rate limiting, helmet, CORS),
  III (blød filgrænse ~200 linjer)
- Modified sections: Udviklingsworkflow (CI-gate uden krav om branch protection)
- Added/removed sections: none
- Deferred TODOs: none
-->

# The Bank Live Constitution

## Core Principles

### I. Rodårsag, genbrug og single source of truth

- Fejl MUST løses ved rodårsagen. Patches, workarounds og symptombehandling er ikke tilladt.
- Før ny kode skrives, MUST eksisterende kode, standardbibliotek og installerede dependencies
  undersøges. Genbrug går forud for nyt. Opfind ikke hjulet igen.
- Hver værdi, regel, type og konfiguration MUST have præcis ét sted, hvor den er defineret.
  Andre steder MUST importere den og ikke kopiere den.
- Koden MUST holde et højt abstraktionsniveau via genbrugelige moduler (fx fælles
  validering, fejlhåndtering, db-adgang), men kun når abstraktionen fjerner reel duplikering.
  Lav ikke spekulative lag, factories eller config "til senere".
- Ændringer MUST være grundige: alle kaldere af en ændret funktion gennemgås, før den ændres.

Begrundelse: Patches og duplikeret logik er den primære kilde til fejl, der kommer igen.

### II. Sikkerhed først (NON-NEGOTIABLE)

- Al input fra klienten MUST valideres på backend ved grænsen (route/controller) med et skema.
  Frontend-validering er kun UX.
- Databaseadgang MUST bruge parametriserede queries. SQL må aldrig bygges via string-konkatenering.
- Hemmeligheder MUST komme fra environment-variabler. `.env` MUST aldrig committes; en
  `.env.example` uden værdier er sandheden for hvilke variabler der findes.
- Passwords MUST hashes med en anerkendt algoritme (bcrypt eller argon2). Aldrig egen kryptografi.
- Pengebeløb MUST lagres og regnes som heltal (øre) eller `NUMERIC`, aldrig som float.
  Pengeoverførsler MUST ske i én databasetransaktion.
- Autorisation MUST tjekkes på backend for hver beskyttet ressource, også ejerskab af data.
- Fejlsvar til klienten MUST ikke lække stack traces, SQL eller interne detaljer.
- Login og andre auth-endpoints MUST være rate-limited.
- Backend MUST sætte security headers via `helmet`, og CORS MUST kun tillade frontendens
  egen origin.

Begrundelse: Det er en bankapplikation. Én sikkerhedsfejl vejer tungere end enhver feature.

### III. Små filer, klar ansvarsfordeling

- Arkitekturen er tre lag: frontend, backend, database. Lagene MUST kun kommunikere via
  backend-API'et. Frontend taler aldrig direkte med databasen.
- Backend MUST adskille routes (HTTP), services (forretningslogik) og data-adgang (queries).
  Forretningslogik må ikke ligge i routes eller React-komponenter.
- Hver fil MUST have ét tydeligt ansvar. Blød grænse: ca. 200 linjer. En fil over grænsen
  deles op, medmindre planen begrunder, hvorfor den hænger sammen.
- Mappestrukturen MUST afspejle ansvar og være forudsigelig, så en ny læser finder koden uden
  at søge.

Begrundelse: Små filer med ét ansvar er lette at læse, teste og ændre for både mennesker og
agenter.

### IV. Kun nødvendig dokumentation

- Kodekommentarer MUST forklare *hvorfor*, aldrig *hvad*. Koden skal kunne læses i sig selv.
  Agenter og udviklere skal læse koden, ikke stole blindt på kommentarer.
- `CLAUDE.md` MUST være ekstremt kort og kun henvise til relevante docs.
- `README.md` MUST kun indeholde det nødvendige: hvad projektet er, og hvordan det startes.
- Dokumentation i `docs/` MUST kun skrives, når den beskriver noget, koden ikke selv kan vise
  (fx arkitekturbeslutninger eller opsætning). Ingen gentagelse af kode i prosa, ingen
  oppustede feature-beskrivelser.
- Forældet dokumentation MUST rettes eller slettes i samme ændring, der gør den forældet.

Begrundelse: Overflødig dokumentation forældes, modsiger koden og bliver støj.

### V. Pragmatisk test

- Kerne-logik (penge, auth, autorisation, validering) MUST have tests. Trivielle funktioner,
  ren UI-markup og getters behøver ikke.
- Tests MUST være få, hurtige og meningsfulde: én test, der fejler, hvis logikken brydes,
  frem for mange tests af det samme.
- Backend-tests SHOULD ramme API'et mod en rigtig PostgreSQL (via Docker) frem for tunge mocks.
- Ingen enterprise-testpyramide, ingen coverage-krav for coverage-krav's skyld.

Begrundelse: Tests skal fange regressioner i det, der betyder noget, uden at blive en byrde.

## Tech stack og rammer

- **Frontend**: React + Vite + Tailwind CSS.
- **Backend**: Node.js + Express.
- **Database**: PostgreSQL. Skemaændringer MUST ske via versionerede migrationer.
- **Infra**: Docker og Docker Compose. Hele stakken MUST kunne startes lokalt med én kommando.
- **Lokale kommandoer**: `Makefile` er den eneste indgang til almindelige opgaver
  (fx `make up`, `make down`, `make test`, `make migrate`). Kommandoer defineres ét sted.
- Nye dependencies MUST begrundes: de skal løse noget, som stdlib, platformen eller en
  eksisterende dependency ikke allerede løser.

## Udviklingsworkflow

- Arbejde udføres som udgangspunkt med agenter, parallelt når opgaverne er uafhængige.
  Agenter MUST følge denne constitution og læse den kode, de ændrer.
- Agenter MUST holde test- og build-kørsler sparsomme: kør det relevante, ikke hele suiten
  ved hver lille ændring.
- GitHub Actions MUST være simpelt og billigt: ét workflow, kører på pull requests og push
  til `main`, med `concurrency` der annullerer forældede kørsler og `paths`-filtre så
  ændringer i fx kun docs ikke trigger test.
- Commits MUST være små og afgrænsede: ét logisk skridt per commit, også under en opgave.
- Hver commit MUST afsluttes med præcis disse co-author-linjer og ingen andre (ingen
  AI-/Claude-co-author):
  ```
  Co-authored-by: nola0002 <nola0002@stud.ek.dk>
  Co-authored-by: johannejeils-ek <joje0006@stud.ek.dk>
  ```
- Agenter MUST aldrig pushe. Push sker kun manuelt af en udvikler, hvilket også sparer
  GitHub Actions-compute.
- CI MUST køre lint og tests. CI MUST være grøn på `main` før aflevering, og en rød kørsel
  rettes ved rodårsagen før nyt arbejde.

## Governance

Denne constitution går forud for alle andre konventioner i projektet. Specs, planer og tasks
MUST overholde den, og `/speckit-analyze` bruges til at tjekke det.

Ændringer kræver en opdatering af denne fil med versionsbump efter semantisk versionering:
MAJOR ved fjernede eller omdefinerede principper, MINOR ved nye principper eller sektioner,
PATCH ved præciseringer. Kompleksitet, der bryder et princip, MUST begrundes eksplicit i
den pågældende plan.

**Version**: 1.2.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
