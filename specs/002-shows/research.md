# Research: Shows

Stack og versioner er uændrede fra [001](../001-back-office-foundation/research.md). Featuren
kræver **ingen nye dependencies**. Her står kun de valg, der er nye i 002.

## 1. Fælles importmodul i stedet for to kopier

- **Decision**: De generiske dele af `backend/src/artists/import/` flyttes til `backend/src/import/`, og både artist- og showimporten bruger dem:
  - `readTable.js`
  - `limits.js`
  - `importBody` fra `import.route.js`
  - `tokenFor`
  - tabelhjælpere: kolonneopslag, rækkeløkke, fejlform `{row, message}`, `byKeys` og `sorted`
  - advisory-låsen

  Det artistspecifikke bliver i `artists/import/`. Showimporten ligger i `backend/src/shows/import/`.

  Låsen omdøbes til `imports.lock(client)` med én fælles nøgle, fordi showimporten kan oprette setups ligesom artistimporten. To samtidige importer skal derfor serialiseres. Rettelser, der udføres (FR-021), tager samme lås, fordi de ændrer det, en igangværende plan bygger på.
- **Rationale**: Constitution II kræver, at reglerne findes ét sted. Constitution I kræver ét udskifteligt importmodul for showdata. Showimportens grænse er `readShowRows(buffer) → { rows, errors }`. Kommer SystemOnes API (tidligst 2027), erstattes kun den funktion. Matching, plan og godkendelse er uafhængige af filen.
- **Alternatives**:
  - Kopiere filerne til `shows/import/`, men det giver dobbelt CSV-parser og dobbelt token.
  - Én generisk "importmotor" med plugins. Der er kun to importer, så det er spekulativt (constitution II).
- **Kaldere, der skal opdateres**: `backend/src/app.js:8` og `backend/test/permissions.test.js:3`.

## 2. Datoer i .xlsx og .csv

- **Decision**: `readTable` laver i dag alle celler om til tekst med `String(cell)`. Så bliver en `Date` fra `read-excel-file` til fx "Sat Dec 05 2026 …". Fremover mappes `Date` til `YYYY-MM-DD` (UTC-komponenter) før `String`.

  Showenes datoparser i `shows/fields.js` accepterer:
  - `YYYY-MM-DD`
  - `D.M.YYYY` (også med `-` eller `/`)
  - et Excel-serienummer (heltal 20000–80000, dag 0 = 1899-12-30). Det bruges, når en celle ikke har datoformat. Testfilen gemmer fx "Start Dato" som 46132 = 2026-04-20.

  Alt andet er en ugyldig række (FR-003).
- **Rationale**: Testfilen har datoer som tal, og et rigtigt SystemOne-udtræk kan have datoformat. Begge skal virke, og CSV giver tekst. Artistimporten har ingen datoer og påvirkes ikke.
- **Alternatives**: Et datobibliotek (dayjs, date-fns) er en unødig dependency for tre formater.

## 3. Tal (honorar og breakeven)

- **Decision**:
  - **Parsing**: Tal parses som tekst til tekst, uden float. Tusindtalspunktummer fjernes, og decimalkomma bliver punktum, så "42.500" og "42500,00" begge giver "42500.00". Excel-tal kommer som `number` og laves til tekst med `toFixed(2)` før parsing.
  - **Gyldighed**: Kun `^\d{1,10}(\.\d{1,2})?$` er gyldigt. En tom celle betyder 0 for honorar og NULL for breakeven.
  - **Lagring**: `numeric(12,2)`. `pg` returnerer `numeric` som tekst, og det beholdes.
  - **Visning**: Frontend formaterer tallet. Honorar 0 vises som "–" (F19).
- **Rationale**: Constitution III forbyder float til honorar. Excel-tal under 10^10 med højst to decimaler er eksakte nok, så `toFixed(2)` er sikkert. Er der flere decimaler, bliver rækken ugyldig.
- **Alternatives**: Øre som `bigint`. Det kræver omregning ved hver visning og giver intet ud over `numeric`.
- **Kendt begrænsning (implementeret)**: `readTable` laver Excel-tal om til tekst før parsing. Derfor er et punktum kun tusindtalsskilletegn, når det grupperer præcis tre cifre. Et Excel-beløb med præcis tre decimaler (fx 1,125) læses som 1125. DKK-honorarer har aldrig tre decimaler. Begrænsningen er markeret med `// ponytail:` i `shows/fields.js`.

## 4. Matching uden show-id (FR-007 til FR-010)

- **Decision**: Matching er en ren funktion `matchShows(rows, shows) → { pairs, possible, unmatchedRows, unmatchedShows }` i `shows/import/matchShows.js`. Den rører hverken database eller fil.
  - **Kandidater**: Shows for samme artist med `start_date >= i dag` eller samme `start_date` som rækken. Shows, der er `cancelled`, er også med (de kan komme tilbage).
  - **Parametre**: setup (SystemOne-navn, eksakt), startdato (eksakt), venue og by (trim og små bogstaver).
  - **Trin**: (1) 4 ens og samme tidspunkt, (2) 4 ens, (3) 3 ens. I hvert trin bygges kandidatpar kun blandt dem, der ikke er parret endnu. Et par dannes kun, når rækken har præcis én kandidat, og showet har præcis én kandidatrække. Uafgjorte går videre til næste trin og ender som mulige match.
  - **Mulige match**: En umatchet række og et umatchet show med ≥ 2 ens parametre (FR-009). Hver række får en liste af kandidater.
- **Rationale**: Gensidig entydighed per trin gør resultatet uafhængigt af rækkefølgen, uden sortering eller "bedste score vinder" (reviewfund 2). Funktionen er kerne-logik, så den får en ren enhedstest med de konkrete eksempler fra spec'en (constitution VI). Testdata har ét tilfælde med samme setup og samme dag (Heden Live og Trekanten). Det løses allerede i trin 2, fordi venue og by er forskellige.
- **Alternatives**:
  - Vægtet score med tærskel. Den er svær at forklare koordinatoren og ikke deterministisk ved lige score.
  - Stabil hash af felterne som id. Den bryder, så snart et felt ændres, og det er præcis problemet.

## 5. Forhåndsvisning, token og valg af mulige match

- **Decision**: Samme mønster som artistimporten:
  - `POST /api/show-imports/preview` med filen som rå body giver planen plus `token = sha256(plan)`.
  - `POST /api/show-imports/apply?token=…&matches=…` sender filen igen.

  `matches` er koordinatorens valg for mulige match: `række:showId` eller `række:new`, kommasepareret, valideret med et pattern i `openapi.yaml`. Serveren genberegner planen under låsen, sammenligner tokenet og kontrollerer, at:
  - valgene dækker præcis de mulige match
  - hvert valgt show er blandt rækkens kandidater
  - intet show er valgt to gange

  Ellers svarer den 400.
- **Rationale**: Ingen mellemlagring af filer, og samme konkurrencesikring som i 001 (FR-006). Valgene er få, så en query-parameter er nok. Express 5 konverterer ikke query-typer (001, research 2), så handleren parser strengen selv.
- **Alternatives**:
  - Gemme forhåndsvisningen på serveren. Det kræver oprydning og ekstra tilstand.
  - Multipart med fil og JSON. Det kræver en ny dependency (multer).

## 6. Ændringer og godkendelse som tidsstempler

- **Decision**: `show_change` har tidsstemplerne `coordinator_approved_at`, `sent_to_agent_at` og `agent_approved_at` i stedet for en statuskolonne. Trinnet beregnes ud fra dem (data-model.md).
  - En ny import, der ændrer et felt igen, opdaterer `new_value` og nulstiller de to første tidsstempler (FR-014).
  - Ændres feltet tilbage til `old_value`, slettes rækken.
  - Godkendte rækker beholdes som historik.
- **Rationale**: Det er 3NF (FR-003 i 001), fordi en status ville være afledt af tidsstemplerne, og hvem og hvornår skal alligevel gemmes (FR-016). En partiel unik indeks sikrer én afventende ændring per felt.
- **Alternatives**: En statuskolonne plus tidsstempler kan komme ud af trit med hinanden.

## 7. Opgaver beregnes, kun mandagsopgaven gemmes (erstattet af §12)

- **Decision**: "Godkend ændringer", "Ret i SystemOne" og "Tjek-up" per artist beregnes ved læsning ud fra ændringer, rettelser og agenter (data-model.md, "Afledte værdier"). Kun `monday_task` er en tabel, fordi "sprunget over" og "ajourført" er beslutninger, ikke data.

  `GET /api/tasks` kalder først `ensureMondayTask(now)`. Den indsætter ugens række med `INSERT … ON CONFLICT DO NOTHING`, hvis klokken er mandag 07:00 Europe/Copenhagen eller senere, der ikke er en åben opgave, og der er valgt en ansvarlig koordinator. `now` gives som parameter, så testen kan simulere en mandag.
- **Rationale**: Der er ingen scheduler i projektet. Mandagsopgaven sender ingen mail og ses kun i "Opgaver", så den skal ikke eksistere, før nogen kigger. Afledte opgaver kan aldrig komme ud af trit med data, fx en tjek-up, der er "åben", selvom alt er godkendt. Det giver også FR-025 ("én åben tjek-up, nye ændringer tilføjes, beholder fristen") gratis.
- **Alternatives**:
  - `node-cron` eller `setInterval`. Det er en ny dependency, kører én gang per instans og skal stadig håndtere nedetid.
  - En opgavetabel for alle typer. Den kræver synkronisering ved hver godkendelse.

## 8. Frister og arbejdsdage

- **Decision**: Frister beregnes i `backend/src/config/tasks.js`: mandag kl. 07, tirsdag kl. 16, 1 og 2 arbejdsdage, tidszonen Europe/Copenhagen og en funktion `addWorkdays(date, n)`. Kun mandag til fredag tæller. En overskredet frist vises med `alert`.
- **Rationale**: FR-029 kræver frister, og constitution I kræver en synlig ansvarlig og frist. Konstanterne ligger ét sted (constitution II).
- **Kendt begrænsning**: Danske helligdage tæller ikke med. Over påske kan en frist derfor lande på en helligdag. `// ponytail:`-kommentaren i koden peger på en helligdagstabel, hvis det bliver et problem. Den nævner også, at fristens klokkeslæt kan flytte sig en time omkring skift til og fra sommertid.

## 9. Mail til agenter

- **Decision**: `backend/src/mail/agentCheckupMail.js(artistName, link)` giver `{subject, text}` og sendes med det eksisterende `sendMail`. Linket er `${FRONTEND_ORIGIN}/opgaver/tjek-up/${artistId}` og kræver almindeligt login, så der er ingen token i linket. Mails sendes efter commit, og en fejl logges uden at rulle afsendelsen tilbage.
- **Rationale**: Det er samme mønster som kodemailen i 001. Mailen er intern (FR-035), og Mailpit fanger den lokalt, så testen kan læse den.
- **Alternatives**: Mail i transaktionen. Så ville en SMTP-fejl rulle koordinatorens godkendelser tilbage.

## 10. Rettelser følger BPMN TO-BE (FR-018, FR-021, FR-027)

- **Decision**: Hvornår showet ændres, afhænger af, hvem der retter:
  - **Koordinatorens rettelse** ændrer showet ved "Rettet i SystemOne" + "OK" ("Ret SystemOne og Back Office").
  - **Agentens rettelse** ændrer showet straks ("Lav rettelser i Back office"), og `applied_at` sættes. Om det er en agentrettelse, afgøres af konteksten: rettelsen er sendt fra tjek-up-siden med `checkup: true`. Serveren verificerer, at showet er i en åben tjek-up (ellers 409). En koordinator, der retter et andet felt på samme show fra godkendelsessiden, laver derfor stadig en koordinatorrettelse (analyse C1).

  Begge rettelser parses med feltets parser fra `fields.js` og ændres under importlåsen. Ingen af dem laver en `show_change`.

  Showet er "Godkendt", når agenten har godkendt. Åbne agentrettelser blokerer ikke, fordi koordinatoren retter SystemOne parallelt. En import med den gamle SystemOne-værdi på et felt med en anvendt, åben rettelse er ingen ændring, så agentens værdi ikke overskrives, før SystemOne er rettet.
- **Rationale**: BPMN TO-BE er source of truth (afklaret 2026-12-05). Constitution v2.3.0 tillader netop disse to måder at ændre Back Office' kopi på. En senere import med en tredje værdi bliver en almindelig ændring, så en rettelse, der ikke kom ind i SystemOne, bliver fanget.
- **Alternatives**:
  - Vente på import for at lukke rettelser. Det er afvist af brugeren.
  - Lade produktionen vente på koordinatoren. Det er afvist, fordi BPMN har en parallel gateway.

## 11. Frontend

- **Decision**: Nye sider genbruger `api`, `useList`, `Table`, `Section`, `PageHead`, `Button`, `Field`, `EmptyState` og `ErrorText`. Nyt:
  - `components/TourplanTable.jsx`: tourplanformatet fra FR-017. Det bruges i både koordinatorens og agentens opgave.
  - `format.js`: ugedag, dato, interval og honorar. Ét sted, fordi der i dag ingen formatering er.
  - Inline-redigering i tourplanen opretter en rettelse. Den følger mønstret fra `ArtistPage` (uncontrolled input, gem ved blur).
  - Menuen udvides med Shows, Opgaver og (for administrator) Indstillinger.
- **Rationale**: Det er genbrug først (constitution II). Tourplanformatet bruges to steder og er derfor en komponent.
- **Alternatives**: Et tabelbibliotek (TanStack Table). Det er unødigt til én liste uden sortering og kun et artistfilter.

## 12. Ugens runde som pipeline (afklaring 2026-12-05 (2))

- **Decision**:
  - Én tabel, `review_round`, med en kolonne per trin (hvem og hvornår). `CHECK`-regler håndhæver rækkefølgen.
  - Trinenes betingelser beregnes i `rounds/conditions.js` ud fra ændringer og rettelser.
  - Godkendelse af et trin sker i én transaktion under importlåsen: betingelsen genberegnes, og trinnet sættes.
  - Runden åbnes som før uden scheduler: ved `GET /tasks`, `GET /rounds/current` og import.
- **Rationale**: Brugeren vil have hvert trin godkendt, og administratorerne skal kunne følge med. Det kræver gemte godkendelser med hvem og hvornår, ikke kun afledte tilstande. Trinene er faste (BPMN), så kolonner er det enkleste og lader databasen afvise forkert rækkefølge.
- **Alternatives**:
  - En generisk workflow- eller trintabel. Det er spekulativt med kun én proces.
  - At beholde mandagsopgaven med afledte trin. Det kan ikke vise, hvem der godkendte hvad, og løser ikke fejlen med lukning ved første afsendelse.

## 13. Oprydning i UI

- **Decision**: Ingen nye dependencies.
  - **Gennemgang og tjek-up**: en artistliste til venstre og én artists tourplan til højre.
  - **Rettelser**: et sidepanel med native `<dialog>`, ét felt ad gangen, med værdien fra SystemOne ved siden af.
  - **Showlisten**: kompakte rækker, grupper per måned og `position: sticky` på overskrifter.
  - **Sidetitel**: `PageHead` får en kompakt variant til arbejdssider.
  - **Overblik**: en pipeline-komponent, `RoundPipeline`, som også bruges på Opgaver.
- **Rationale**: Skærmbillederne (184 shows) viste en gennemgang på 23.800 px med 368 knapper, en showliste på ca. 85 px per række og opgaver, der stod to gange. Grundproblemet er, at alt vises samtidig og er lige vigtigt. En liste ved siden af én detalje, ét primært valg per side og redigering af ét felt ad gangen fjerner det uden et komponentbibliotek.
- **Alternatives**:
  - Et UI-bibliotek (fx Radix eller Headless UI). Det er unødigt, når `<dialog>` og CSS dækker behovet.
  - Paginering af den lange liste. Det skjuler problemet uden at give retning.

## 14. Mail til koordinatoren ved agentrettelser

- **Decision**: Når en tjek-up afsluttes med rettelser, sendes én intern mail til den ansvarlige koordinator. Uden koordinator går den til administratorerne. Mailen laves af `mail/agentCorrectionsMail.js` og sendes efter commit med `sendMail`.
- **Rationale**: BPMN "Send meddelelse med rettelser". Afklaret 2026-12-05 (2).
