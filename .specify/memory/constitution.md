# The Back Office Constitution

## Core Principles

### I. Produktet og kunden

- SystemOne MUST være eneste sandhed for showdata. Rettelser MUST altid udføres i SystemOne af
  en koordinator. Back Office må kun ændre sin egen kopi af showdata på to måder: når
  koordinatoren har bekræftet en rettelse udført i SystemOne, eller når artistens agent har
  rettet et show i sit tjek-up (BPMN TO-BE: agentens rettelser går parallelt til koordinatoren
  og produktionen). Back Office MUST aldrig skrive til SystemOne eller gøre ikke-offentlige
  shows offentlige.
- Showdata MUST komme ind gennem ét udskifteligt importmodul, så CSV-upload kan erstattes af
  SystemOnes API uden ændringer i resten af systemet.
- Mennesket MUST bevares: intet sendes fuldautomatisk til artister, musikere eller crew. En
  medarbejder godkender før udsendelse og kan tilføje sin egen personlige tekst.
- Korrekthed går forud for hastighed. Dato, tid, sted og honorar i en udsendt tourplan MUST
  stemme med seneste import eller med en rettelse, som artistens agent har lavet eller
  koordinatoren har bekræftet udført i SystemOne. En faktuel fejl i en udsendt plan er en kritisk fejl.
- Hver modtager MUST kun se de datoer, der er udgivet til dem. Honorar MUST aldrig vises for
  band, crew eller produktion.
- Processen må ikke hænge: alt, der venter, MUST have en synlig ansvarlig og en frist. En
  freelancer, der ikke svarer inden fristen, regnes som ledig.
- Freelancere MUST kunne læse og svare via mail og link uden at oprette en konto.

Begrundelse: Kundens værdi er relationen til artister og hold. Artisten er arbejdsgiver og
bestemmer, og freelancere arbejder under usikre vilkår, hvor én forkert dato koster dem
arbejde. Løsningen må gøre processen hurtigere, men aldrig upersonlig eller upræcis.

### II. Rodårsag, genbrug og single source of truth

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

### III. Sikkerhed først (NON-NEGOTIABLE)

- Al input fra klienten MUST valideres på backend ved grænsen (route/controller) med et skema.
  Frontend-validering er kun UX. CSV-upload MUST valideres på filtype, størrelse og kolonner.
- Databaseadgang MUST bruge parametriserede queries. SQL må aldrig bygges via string-konkatenering.
- Hemmeligheder (fx DB-kodeord og Office 365-nøgler) MUST komme fra environment-variabler.
  `.env` MUST aldrig committes; en `.env.example` uden værdier er sandheden for hvilke
  variabler der findes.
- Medarbejdere MUST logge ind med Office 365. Systemet MUST ikke gemme medarbejderpasswords.
  Undtagelse: Indtil Office 365-login er implementeret, må en lokal udviklings-login bruges i
  udviklingsmiljøet. Backend MUST nægte at starte i produktion, hvis den er slået til, og den
  MUST ligge isoleret, så Office 365 kan erstatte den uden ændringer i resten af systemet.
- Links til freelancere MUST være uforudsigelige, tidsbegrænsede og kun give adgang til den
  pågældende freelancers egne datoer.
- Adgang MUST være rollebaseret og tjekkes på backend for hver beskyttet ressource, også
  ejerskab af data. Frontend skjuler kun; den beskytter ikke.
- Persondata om freelancere MUST begrænses til det nødvendige (navn, mail, telefon), og der
  MUST være en defineret regel for sletning (GDPR).
- Honorarer MUST lagres og regnes som heltal (øre) eller `NUMERIC`, aldrig som float.
- Fejlsvar til klienten MUST ikke lække stack traces, SQL eller interne detaljer.
- Login og andre auth-endpoints MUST være rate-limited.
- Backend MUST sætte security headers via `helmet`, og CORS MUST kun tillade frontendens
  egen origin.

Begrundelse: Systemet indeholder persondata om ca. 500 freelancere og fortrolige honorarer.
Ét læk skader kundens tillidsforhold til artister og hold mere end enhver manglende feature.

### IV. Små filer, klar ansvarsfordeling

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

### V. Kun nødvendig dokumentation

- Kodekommentarer MUST forklare *hvorfor*, aldrig *hvad*. Koden skal kunne læses i sig selv.
  Agenter og udviklere skal læse koden, ikke stole blindt på kommentarer.
- `CLAUDE.md` MUST være ekstremt kort og kun henvise til relevante docs.
- `README.md` MUST kun indeholde det nødvendige: hvad projektet er, og hvordan det startes.
- Dokumentation i `docs/` MUST kun skrives, når den beskriver noget, koden ikke selv kan vise
  (fx arkitekturbeslutninger eller opsætning). Ingen gentagelse af kode i prosa, ingen
  oppustede feature-beskrivelser.
- Forældet dokumentation MUST rettes eller slettes i samme ændring, der gør den forældet.

Begrundelse: Overflødig dokumentation forældes, modsiger koden og bliver støj.

### VI. Pragmatisk test

- Kerne-logik (import og datarensning, honorar, auth, autorisation, synlighed, validering)
  MUST have tests. Trivielle funktioner, ren UI-markup og getters behøver ikke.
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
- **Design**: Design-tokens (farver, typografi, afstande) MUST defineres ét sted, i
  Tailwind-temaet. Komponenter bruger tokens, aldrig hårdkodede værdier.
- Skrifttyper MUST hostes af applikationen selv. Ingen Google Fonts eller anden ekstern CDN,
  da det sender brugernes IP-adresser til tredjepart (GDPR).
- Alert-farven (rød) MUST kun bruges til ting, der kræver handling. Aldrig som pynt.
- Mockups i `docs/design/` er kun visuel reference for udseende og flow. De følger hverken
  stack eller principper og MUST ikke kopieres som kode.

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
- Vigtige prompts MUST gemmes løbende i Prompt-log i ClickUp (Dokumentation → Prompt-log)
  i samme session, som de bruges, ikke bagefter. Vigtig betyder prompts, der former
  constitution, spec, plan, tasks eller en arkitekturbeslutning, eller som løser en væsentlig
  fejl. Hver række har dato, hvem, værktøj/Spec Kit-fase, prompt og hvad der kom ud af det.
- Agenter MUST aldrig pushe. Push sker kun manuelt af en udvikler, hvilket også sparer
  GitHub Actions-compute.
- CI MUST køre lint og tests. CI MUST være grøn, før der merges til `main`, og en rød kørsel
  rettes ved rodårsagen før nyt arbejde.

## Governance

Denne constitution går forud for alle andre konventioner i projektet. Specs, planer og tasks
MUST overholde den, og `/speckit-analyze` bruges til at tjekke det.

Ændringer kræver en opdatering af denne fil med versionsbump efter semantisk versionering:
MAJOR ved fjernede eller omdefinerede principper, MINOR ved nye principper eller sektioner,
PATCH ved præciseringer. Kompleksitet, der bryder et princip, MUST begrundes eksplicit i
den pågældende plan.

**Version**: 2.3.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-05
