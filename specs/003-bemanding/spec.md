# Feature Specification: Bemanding (produktionsansvarlig og freelancernes svar)

**Feature Branch**: `003-bemanding`

**Created**: 2026-12-06

**Status**: Implemented

**Input**: User description: "Næste funktion er, at musikere siger ja eller nej til et show. Når ugens runde er i gang, og den ansvarlige til sidst har trykket OK på en artists eller agentens rettelser, skal showene sendes til artistens produktionsansvarlige (et nyt felt på artisten; en intern medarbejder ligesom agenten). Den produktionsansvarlige finder pr. show pr. artist ud af, hvilke freelancere der skal med, og godkender dem: enten pr. show eller for hele artisten. Derefter trykker de 'Send mail', og freelancerne får besked om, at der er nye shows, som de skal godkende eller afvise, hvis de ikke kan. En freelancer får én mail pr. artist, ikke én pr. show. Den produktionsansvarlige må lade nogle shows blive og vende tilbage til dem i en senere omgang, og kan ændre freelancere pr. show eller for hele setuppet, mens de godkender. Freelanceren logger ind og ser et overblik over alle sine shows eller pr. artist. Freelanceren godkender eller afviser pr. show, men kan lave massehandlinger. En afvisning kræver en begrundelse, som står hos medarbejderne i systemet, så man kan se, hvem der kan hvornår. En afvisning giver også en mail mellem freelanceren og den produktionsansvarlige med begrundelsen. Afviser freelanceren flere shows for samme artist, samles de i én mail."

**Kilder**: BPMN TO-BE v4 (lanes Produktionsansvarlig og Freelancer: "Send showdata" → "Bekræft dato"); constitution v3.0.0 (I: mennesket bevares, synlighed, frister og freelancerlinks; III: adgang og persondata); 002-shows (runde, trin 5 "send videre", showets egen freelancerliste FR-048 og FR-054).

## Clarifications

### Session 2026-12-06

- Q: Hvornår kommer et show til den produktionsansvarlige? → A: Når koordinatoren sender artisten videre i ugens runde (trin 5, enkeltvis eller ved godkendelse af trinnet). Da er agentens tjek og rettelser godkendt, og det er BPMN's "Send showdata".
- Q: Hvem er produktionsansvarlig? → A: En aktiv medarbejder valgt per artist, ligesom agenten. Det er en jobfunktion, ikke en systemrolle.
- Q: Hvad godkender den produktionsansvarlige? → A: Showets freelancerliste. Et show eller alle shows for artisten kan godkendes med ét valg. Uden godkendelse sendes intet til freelancerne (constitution I: mennesket bevares).
- Q: Hvor mange mails får en freelancer? → A: Én per artist per afsendelse med alle de shows, freelanceren skal svare på for den artist. Den produktionsansvarlige kan skrive en personlig tekst i mailen (constitution I).
- Q: Hvad betyder det, når en freelancer ikke svarer? → A: Freelanceren regnes som ledig efter fristen (constitution I). Det vises som "Ledig (intet svar)".
- Q: Hvem får afvisningsmailen? → A: Artistens produktionsansvarlige med freelanceren som kopi og svar-til, så de kan tale videre i samme tråd. Uden produktionsansvarlig går den til den ansvarlige koordinator eller administratorerne (som 002 FR-029).
- Q: Hvordan får den produktionsansvarlige besked om afvisninger i systemet? → A: Som én notifikation per artist i Opgaver. Den forsvinder, når den produktionsansvarlige trykker "Set".
- Q: Ændrer et show sig efter afsendelsen (ny runde), skal freelancerne så svare igen? → A: Ja. Showet kommer tilbage til den produktionsansvarlige, og ved næste afsendelse bliver freelancerne spurgt igen, så ingen har sagt ja til en dato, der ikke gælder længere (constitution I: korrekthed).

### Session 2026-12-06 (2): Analyse

`/speckit-analyze` fandt seks fund (1 kritisk, 2 høje, 2 mellem, 1 lav). De rettes ved rodårsagen:

- **C1** (constitution I: korrekthed, mennesket bevares): En freelancer, der fjernes fra et show efter at være spurgt, forsvinder uden besked, også efter at have svaret "Kan". → A: Fjernelsen gemmes og sendes med næste "Send mail" som "Du er ikke længere med på" (FR-020). Intet sendes uden den produktionsansvarliges afsendelse.
- **H1** (FR-019, edge case): "Set" markerede afvisninger ud fra show og freelancer. En ny afvisning af samme show, mens siden var åben, blev markeret som set uden at være vist. → A: "Set" sender også afvisningens tidspunkt og rammer kun præcis den viste.
- **H2** (FR-006, brugerens beskrivelse): Setuppets freelancere kunne kun ændres via et link til artistsiden, ikke "mens de godkender". → A: Bemandingssiden kan rette setuppets freelancere og opdatere artistens kommende shows, med samme komponenter som artistsiden (constitution II).
- **M1** (SC-002, plan "Performance Goals"): Hvert show-kort hentede alle freelancere (ca. 500) til "Tilføj freelancer". → A: Listen hentes først, når formularen åbnes.
- **M2** (constitution VI): Ingen test af, at freelancere spørges igen efter en ny overdragelse (FR-012, US3 scenarie 6), eller af én afvisningsmail per artist på tværs af artister (US5 scenarie 2). → A: Tests tilføjes.
- **L1** (constitution II): Reglen "ikke spurgt siden overdragelsen" står både i SQL (`staffing.js`) og i `memberState`. → A: Accepteret. SQL'en skal bruge den til opgaver og afsendelse, og JS'en til frist og visning. Begge steder henviser til hinanden.

### Session 2026-12-06 (3): Trin 7, artister én ad gangen og "Ikke løst"

- Q: Hvordan kommer en artist til produktionen? → A: Som et trin for sig, "Send til produktion" (trin 7), som man kan følge med i. Hver artist går sin egen vej efter agenten: Afventer agent → Tjekket → Sendt videre → Ret i SystemOne (hvis agenten har rettelser) → Klar til produktion → Sendt til produktion. "Send videre" er ikke længere overdragelsen (FR-002 ændret).
- Q: Skal én artist kunne gå hele vejen uden de andre? → A: Ja. Hver artist kan sendes videre og til produktion alene. Godkendelsen af trin 5 og 7 sender resten samlet.
- Q: Venter "Send til produktion" på, at agentens rettelser er rettet i SystemOne? → A: Nej. Rettelserne står allerede på showet (constitution I, BPMN: parallelt). Er de ikke rettet, kræver afsendelsen en bekræftelse, som trin 3 i 002.
- Q: Hvad viser Overblik efter afsendelse til agenterne? → A: Hvor mange artister der er klar til at sende videre og klar til produktion, og om alle agenter er færdige.
- Q: Hvad sker der, når en ny uges runde åbner, og sidste uges stadig venter på agenten eller på produktionen? → A: Den gamle runde lukkes som "Ikke løst", og det, der mangler, går ind i den nye runde. Ændringer, agenten ikke har godkendt, sendes til agenten igen med den nye runde (koordinatorens godkendelse bevares). Tjekkede og videresendte artister flytter med deres status, og åbne agentrettelser flytter med. De gamle agentopgaver forsvinder og kommer igen fra den nye runde. Shows, der allerede er sendt til produktion, bliver i bemandingen.
- Q: Hvordan ser den produktionsansvarlige mere om showet? → A: Show-kortet viser også setlængde, scene, noter, setup-tekst og SystemOne-status. Åbnes showet fra bemandingen, fører brødkrummen tilbage dertil.
- Q: Skal en afvisning give den produktionsansvarlige en opgave? → A: Ja. Ud over notifikationen (FR-019) holder showet opgaven "Bemanding" åben som "Find afløser", indtil freelanceren er skiftet eller fjernet (FR-015). En freelancer, der har afvist, får ingen fjernelse, fordi freelanceren allerede ved det.
- Q: Kan man se svarene på showet? → A: Ja. Showsiden viser for hver freelancer, om den er spurgt, og hvad den har svaret, og hvem der godkendte freelancerne (FR-026).
- Q: Skal man kunne skifte en freelancer? → A: Ja. "Skift" erstatter en freelancer med en anden i ét trin; relationen følger med og kan rettes. Den gamle får en fjernelse (FR-020), og den nye står som "Ikke sendt".

### Session 2026-12-06 (4): Skift, "Kan" for freelanceren og svar-link uden login

- Q: Hvad sker der med den nye freelancer ved "Skift"? → A: Den produktionsansvarlige har aftalt det, så den nye står som "Kan" med det samme og spørges ikke (FR-025, FR-027).
- Q: Kan den produktionsansvarlige svare for en freelancer? → A: Ja, "Kan" kan registreres for en freelancer på showet, fx efter et opkald. Det gemmes, hvem der registrerede svaret (FR-027).
- Q: Skal freelanceren logge ind for at svare? → A: Nej. Mailens link indeholder et token, der kun giver adgang til freelancerens egne shows, og som udløber, når svaret er registreret (FR-028, constitution I og III; levetid og samling præciseret i Session (5)). "Mine shows" med login findes stadig.
- Q: Hvorfor virkede "Skift" ikke? → A: Udviklingsserveren læste kontrakten ved opstart og genstartede kun ved ændringer i koden, så den nye rute blev afvist. Den genstarter nu også, når kontrakten ændres.

### Session 2026-12-06 (5): Ét link per freelancer, 7 dage og filter i bemandingen

- Q: Hvad sker der med gamle links, når freelanceren får en ny mail? → A: De dør. Det nye link samler alle de shows, freelanceren mangler at svare på, også for andre artister, grupperet per artist (FR-028).
- Q: Hvor længe virker linket? → A: 7 dage. Et brugt, udløbet eller erstattet link beder om login med freelancer-fanen valgt.
- Q: Hvordan skelnes nye shows fra gamle i bemandingen? → A: Faner: "Nye" (til godkendelse, klar til afsendelse, find afløser), "Sendt" og "Alle", som standard "Nye" (FR-029).
- Q: Freelancer-login beholdt mailen i kodefeltet. → A: Rodårsag: de to trin genbrugte det samme input-felt. De er nu to formularer.

### Session 2026-12-06 (6): Opdatér til setuppet fra bemandingen

- Q: Skal den produktionsansvarlige kunne opdatere freelancerne til setuppet, mens de godkender? → A: Ja. Masseopdateringen står synligt over listen, og hvert show, der afviger fra setuppet, viser forskellen og kan opdateres alene, som på showsiden. Et manuelt ændret show springes over af masseopdateringen og får en notits med hvem og hvornår, og det kan overrules med en bekræftelse (FR-030).

### Session 2026-12-11: Efterdokumentation

Byggedes 08.12 (`af83104`) uden at spec'en blev opdateret først; skrevet ind her bagefter ud fra koden.

- Q: Hvis logo skal mails til freelancere have? → A: The Bank Live's, fordi de er firmaets mails til sine folk. Interne mails beholder The Back Office's (FR-031).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Artisten har en produktionsansvarlig, og sendte artister går til produktionen (Priority: P1)

**Som** koordinator **vil jeg**, at en artist, jeg sender videre i ugens runde, havner hos artistens produktionsansvarlige, **så** bemandingen starter, uden at jeg skal give besked.

En medarbejder vælger artistens produktionsansvarlige på artistens redigeringsside, ligesom agenten. Når koordinatoren sender en tjekket artist videre i runden (trin 5), eller godkender trin 5, så alle tjekkede artister sendes videre, bliver artistens shows fra runden sendt til produktionen. Den produktionsansvarlige får opgaven "Bemanding: artist" i Opgaver med en frist.

**Why this priority**: Uden et sted, hvor showene havner, er der intet at bemande.

**Independent Test**: Vælg en produktionsansvarlig for en artist. Kør en runde til trin 5, og send artisten videre. Bekræft, at den produktionsansvarlige har én opgave "Bemanding" for artisten, og at bemandingssiden viser rundens shows.

**Acceptance Scenarios**:

1. **Given** en artist, **When** en medarbejder vælger en aktiv medarbejder som produktionsansvarlig, **Then** gemmes det, og skiftet logges med hvem og hvornår. En deaktiveret eller ukendt bruger afvises.
2. **Given** en tjekket artist i trin 5, **When** koordinatoren sender artisten videre, **Then** er artistens kommende shows fra runden sendt til produktionen og venter på godkendelse af freelancerne.
3. **Given** en artist uden produktionsansvarlig, **When** artisten sendes videre, **Then** står opgaven som "Vælg produktionsansvarlig" hos den ansvarlige koordinator (eller administratorerne), så intet venter uden en ansvarlig.
4. **Given** et aflyst show eller et show med en startdato før i dag, **When** artisten sendes videre, **Then** skal showet ikke bemandes.

---

### User Story 2 - Den produktionsansvarlige godkender freelancerne per show eller for hele artisten (Priority: P1)

**Som** produktionsansvarlig **vil jeg** se artistens shows med deres freelancere og godkende dem enkeltvis eller alle på én gang, **så** jeg kun sender det, jeg har tjekket, og kan vente med resten.

Bemandingssiden viser én artist ad gangen. Hvert show har dato, tid, venue, by, setup og showets freelancere med relation og svar. Den produktionsansvarlige kan tilføje og fjerne freelancere på det enkelte show (som i 002 FR-054) og følge et link til artistens side for at ændre setuppets freelancere og opdatere de kommende shows (002 FR-048). Hvert show kan godkendes alene, eller alle shows, der venter, kan godkendes med ét valg. Shows, der ikke godkendes, bliver stående til en senere omgang.

**Why this priority**: Godkendelsen er det menneskelige tjek, før noget sendes til freelancerne (constitution I).

**Independent Test**: Med tre shows til bemanding: godkend ét show alene, ret freelancerne på et andet, og lad det tredje stå. Bekræft, at kun det første er godkendt, og at de to andre stadig venter.

**Acceptance Scenarios**:

1. **Given** shows til bemanding, **When** den produktionsansvarlige åbner bemandingen for artisten, **Then** vises de kommende shows med freelancere, relation, svar og status: "Til godkendelse", "Klar til afsendelse" eller "Sendt".
2. **Given** et show til godkendelse, **When** den produktionsansvarlige godkender det, **Then** gemmes hvem og hvornår, og showet er klar til afsendelse.
3. **Given** flere shows til godkendelse, **When** den produktionsansvarlige godkender alle, **Then** godkendes præcis de viste shows.
4. **Given** et godkendt show, **When** en freelancer tilføjes, **Then** står den nye freelancer som "Ikke sendt", og showet er igen klar til afsendelse.
5. **Given** et show, der ikke skal bemandes (aflyst, fortid eller ikke sendt til produktionen), **When** nogen forsøger at godkende det (også ved at kalde systemet direkte), **Then** afvises det.

---

### User Story 3 - "Send mail" giver hver freelancer én mail per artist (Priority: P2)

**Som** produktionsansvarlig **vil jeg** sende de godkendte shows til freelancerne med ét tryk og en personlig tekst, **så** hver freelancer får én samlet mail per artist i stedet for en mail per show.

"Send mail" sender for alle godkendte shows for artisten, hvor en freelancer endnu ikke er spurgt. Hver freelancer får én mail med showene (dato, tid, venue, by, relation), svarfristen, den personlige tekst og et link til "Mine shows" for artisten. Freelancerne kan derefter se showene. Honorar står aldrig i mailen eller hos freelanceren.

**Why this priority**: Mailen er det, der flytter arbejdet til freelancerne, men kræver US1 og US2.

**Independent Test**: Godkend to shows med samme to freelancere og et tredje med én af dem. Send. Bekræft præcis to mails: den ene freelancer får tre shows, den anden to. Send igen: ingen nye mails.

**Acceptance Scenarios**:

1. **Given** godkendte shows, **When** den produktionsansvarlige trykker "Send mail", **Then** får hver freelancer på showene præcis én mail for artisten med de shows, freelanceren er på, og afsendelsen logges.
2. **Given** en personlig tekst, **When** der sendes, **Then** står teksten øverst i hver mail.
3. **Given** at intet godkendt show har en freelancer, der ikke er spurgt, **When** der sendes, **Then** afvises det med en forklaring, og ingen mails sendes.
4. **Given** et show, der ikke er godkendt, **When** der sendes, **Then** kommer det ikke med, og dets freelancere kan ikke se det.
5. **Given** en deaktiveret freelancer på et godkendt show, **When** der sendes, **Then** får den freelancer ingen mail.
6. **Given** et sendt show, der får ændringer i en senere runde og sendes videre igen, **When** den produktionsansvarlige godkender og sender igen, **Then** bliver freelancerne spurgt igen, og deres tidligere svar gælder ikke længere.
7. **Given** en spurgt freelancer, der fjernes fra et show, **When** den produktionsansvarlige trykker "Send mail", **Then** står showet under "Du er ikke længere med på" i freelancerens mail for artisten, også når der ikke er nye shows.

---

### User Story 4 - Freelanceren ser sine shows og svarer ja eller nej, også for mange på én gang (Priority: P2)

**Som** freelancer **vil jeg** se alle de shows, jeg er spurgt til, samlet eller per artist, og svare på dem enkeltvis eller mange på én gang, **så** jeg hurtigt kan melde tilbage og ikke mister arbejde på en forkert dato.

Freelanceren logger ind med kode på mail (uden konto, som i 001) og ser "Mine shows": én liste i datoorden, der kan filtreres på artist. Hvert show har dato, tid, venue, by, artist, setup, relation, setlængde, scene, noter, svarfrist og freelancerens svar. Freelanceren vælger et eller flere shows og trykker "Kan" eller "Kan ikke". "Kan ikke" kræver en begrundelse. Et svar kan ændres.

**Why this priority**: Svaret er hele formålet, men kræver en afsendelse (US3).

**Independent Test**: Log ind som freelancer med tre shows for to artister. Filtrér på den ene artist. Vælg begge dens shows og svar "Kan". Vælg det tredje og svar "Kan ikke" uden begrundelse (afvist) og med begrundelse (gemt).

**Acceptance Scenarios**:

1. **Given** en freelancer med sendte shows, **When** freelanceren åbner "Mine shows", **Then** vises kun de shows, freelanceren er spurgt til, uden honorar eller breakeven.
2. **Given** listen, **When** freelanceren vælger en artist, **Then** vises kun den artists shows, og valget står i URL'en, så mailens link åbner listen for artisten.
3. **Given** flere valgte shows, **When** freelanceren svarer "Kan", **Then** gemmes svaret for hvert show med tidspunkt.
4. **Given** valgte shows, **When** freelanceren svarer "Kan ikke" uden begrundelse, **Then** afvises det.
5. **Given** et show, freelanceren ikke er spurgt til, et aflyst show eller en anden freelancers show, **When** freelanceren forsøger at svare eller se det (også ved at kalde systemet direkte), **Then** afvises det.
6. **Given** en freelancer, der ikke har svaret, **When** fristen er overskredet, **Then** vises freelanceren som "Ledig (intet svar)" hos medarbejderne (constitution I).
7. **Given** et sendt show, der senere er aflyst, **When** freelanceren åbner listen, **Then** står det som "Aflyst" uden svarmulighed.

---

### User Story 5 - En afvisning når den produktionsansvarlige og står i systemet (Priority: P3)

**Som** produktionsansvarlig **vil jeg** få besked, når en freelancer ikke kan, med begrundelsen, og kunne se det senere, **så** jeg kan finde en afløser og vide, hvem der kan hvornår.

Afviser en freelancer et eller flere shows i ét svar, får artistens produktionsansvarlige én mail per artist med alle de afviste shows og begrundelsen. Freelanceren står som kopi og svar-til, så de kan skrive sammen. Afvisningen står ved freelanceren på bemandingssiden og på freelancerens side hos medarbejderne, også efter at freelanceren er fjernet fra showet. Den produktionsansvarlige får desuden en notifikation som én opgave per artist, "Afvisninger: artist", med de afviste shows. Opgaven forsvinder, når den produktionsansvarlige trykker "Set".

**Why this priority**: Afvisningen er undtagelsen, men uden den hænger processen.

**Independent Test**: Lad en freelancer afvise tre shows for artist A og ét for artist B i ét svar. Bekræft præcis to mails (én til A's og én til B's produktionsansvarlige). Bekræft én opgave "Afvisninger" for A med tre shows og én for B. Tryk "Set" for A: opgaven forsvinder, og B's står. Fjern freelanceren fra et af A's shows: afvisningen står stadig på freelancerens side.

**Acceptance Scenarios**:

1. **Given** en freelancer, der afviser flere shows for samme artist i ét svar, **When** svaret gemmes, **Then** sendes én mail til artistens produktionsansvarlige med alle de afviste shows og begrundelsen, med freelanceren som kopi og svar-til.
2. **Given** afviste shows for to artister i ét svar, **When** svaret gemmes, **Then** sendes én mail per artist.
3. **Given** et svar "Kan", **When** det gemmes, **Then** sendes ingen mail.
4. **Given** en afvisning, **When** en medarbejder åbner bemandingen eller freelancerens side, **Then** vises afvisningen med show, begrundelse og tidspunkt.
5. **Given** en artist uden produktionsansvarlig, **When** en freelancer afviser, **Then** går mailen til den ansvarlige koordinator eller administratorerne.
6. **Given** nye afvisninger for en artist, **When** den produktionsansvarlige åbner Opgaver, **Then** står der én opgave "Afvisninger: artist" med antallet af afviste shows, uanset hvor mange freelancere og svar de kommer fra.
7. **Given** en opgave "Afvisninger", **When** den produktionsansvarlige trykker "Set", **Then** forsvinder opgaven, og det gemmes, hvem der så afvisningerne hvornår. Afvisningerne står stadig på bemandingssiden og freelancerens side.
8. **Given** en set afvisning, **When** freelanceren afviser det samme show igen eller et nyt show for artisten, **Then** kommer opgaven igen med kun de nye afvisninger.

### User Story 6 - Artister går til produktion én ad gangen i trin 7 (Priority: P1)

**Som** koordinator **vil jeg** se, hvor hver artist er efter agenten, og sende den videre og til produktion, når den er klar, **så** én artist, der venter, aldrig holder de andre tilbage. **Som** administrator **vil jeg** kunne følge det i et trin for sig.

**Independent Test**: Send to artister til agenterne. Lad den ene agent godkende med en rettelse. Send artisten videre: den står "Ret i SystemOne". Markér rettelsen rettet: "Klar til produktion". Send den til produktion: den produktionsansvarlige har en opgave, og den anden artist venter stadig på sin agent.

**Acceptance Scenarios**:

1. **Given** en tjekket artist, **When** koordinatoren sender den videre, **Then** står den "Ret i SystemOne" med åbne agentrettelser, ellers "Klar til produktion". Intet er sendt til produktionen endnu.
2. **Given** en artist "Klar til produktion", **When** koordinatoren sender den til produktion, **Then** går rundens shows for artisten til den produktionsansvarlige (FR-002), og det gemmes med hvem og hvornår.
3. **Given** en artist med åbne agentrettelser, **When** koordinatoren sender den til produktion uden bekræftelse, **Then** afvises det med det, der mangler. Med bekræftelse sendes den, og rettelserne fortsætter i "Ret i SystemOne".
4. **Given** trin 6 er godkendt, **When** trin 7 godkendes, **Then** sendes alle tjekkede artister videre og til produktion, og runden lukkes som afsluttet.
5. **Given** en runde efter afsendelse til agenterne, **When** man åbner Overblik, **Then** står det, hvor mange artister der er klar til at sende videre og klar til produktion, og om alle agenter er færdige.

---

### User Story 7 - En uafsluttet runde lukkes som "Ikke løst" og samles op af næste uge (Priority: P2)

**Som** koordinator **vil jeg**, at det, der ikke blev færdigt i sidste uges runde, automatisk kommer med i denne uges, **så** jeg ikke har to runder og forældede opgaver at holde styr på, når jeg er bagud.

**Independent Test**: Send to artister til agenterne. Lad den ene agent godkende, og send artisten videre. Simulér næste mandag. Bekræft, at den gamle runde er "Ikke løst", at den nye runde har den videresendte artist "Klar til produktion" og den anden artist klar til at blive sendt til agenten igen, og at den gamle agentopgave er væk.

**Acceptance Scenarios**:

1. **Given** en sendt runde fra sidste uge, der ikke er lukket, **When** en ny uges runde åbner, **Then** lukkes den gamle som "Ikke løst" uden en bruger som lukker.
2. **Given** ændringer, agenten ikke har godkendt, **When** runden lukkes som "Ikke løst", **Then** er de godkendt af koordinatoren og ikke sendt, så næste "Send til agenter" sender dem, og agentens gamle opgave forsvinder.
3. **Given** en tjekket eller videresendt artist, der ikke er sendt til produktion, **When** runden lukkes som "Ikke løst", **Then** står artisten med samme status i den nye runde og kan sendes videre og til produktion derfra.
4. **Given** åbne agentrettelser, **When** runden lukkes som "Ikke løst", **Then** står de i den nye rundes trin 6.
5. **Given** en artist, der allerede er sendt til produktion, **When** runden lukkes som "Ikke løst", **Then** bliver artistens shows i bemandingen uændret.

### Edge Cases

- Koordinatoren sender artisten videre, mens den produktionsansvarlige er midt i en bemanding. Shows fra runden, der allerede er godkendt, mister godkendelsen, fordi de kan være ændret, og venter igen.
- En freelancer fjernes fra et show efter afsendelsen (enkeltvis eller ved en opdatering til setuppets freelancere). Freelanceren kan ikke længere se showet og får besked med næste "Send mail" (FR-020). Tilføjes freelanceren igen før afsendelsen, sendes ingen fjernelse, og freelanceren spørges igen.
- Showets freelancere opdateres til setuppets (002 FR-048). Freelancere, der stadig er på showet med samme relation, beholder deres svar.
- Et show uden freelancere kan godkendes, men giver ingen mail.
- Mailen fejler. Afsendelsen er gemt, og freelanceren ser showene ved login; fejlen logges.
- Den produktionsansvarlige deaktiveres. Artisten har så ingen produktionsansvarlig, og opgaven går til koordinatoren som "Vælg produktionsansvarlig".
- En freelancer afviser, og den produktionsansvarlige har siden åben. "Set" markerer kun de afvisninger, siden viste, også når freelanceren afviser det samme show igen imens, så en ny afvisning ikke forsvinder uset.
- En freelancer slettes (GDPR, 001). Svar og afvisninger slettes med freelanceren.

## Requirements *(mandatory)*

### Functional Requirements

**Produktionsansvarlig**

- **FR-001**: Hver artist MUST kunne have højst én produktionsansvarlig, som er en aktiv medarbejder. Interne MUST kunne vælge og skifte den på artistens redigeringsside. Skiftet MUST logges med hvem og hvornår. En deaktiveret produktionsansvarlig regnes som ingen.
- **FR-002**: Når koordinatoren sender en artist til produktion i ugens runde (FR-021, også ved godkendelse af trin 7), MUST artistens shows med ændringer sendt i runden sendes til produktionen. En eventuel tidligere godkendelse af freelancerne på de shows MUST fjernes, så de godkendes igen.
- **FR-003**: Et show MUST bemandes, når det er sendt til produktionen, ikke er aflyst og har startdato i dag eller senere.

**Godkendelse og afsendelse**

- **FR-004**: Interne MUST kunne se en artists shows til bemanding med showets freelancere, relation, svar og status per show: "Til godkendelse" (ikke godkendt), "Klar til afsendelse" (godkendt, og mindst én aktiv freelancer er ikke spurgt) eller "Sendt".
- **FR-005**: Interne MUST kunne godkende freelancerne på ét eller flere shows for én artist ad gangen. Kun shows, der skal bemandes (FR-003), MUST kunne godkendes. Godkendelsen MUST gemmes med hvem og hvornår.
- **FR-006**: Freelancerne på et show MUST kunne ændres som i 002 FR-054 og for hele setuppet som i 002 FR-048, begge direkte på bemandingssiden. En freelancer, der tilføjes et godkendt show, MUST stå som "Ikke sendt". En opdatering til setuppets freelancere MUST bevare svar og afsendelse for freelancere, der bliver på showet med samme relation.
- **FR-007**: "Send mail" MUST for én artist spørge alle aktive freelancere på artistens godkendte shows, der skal bemandes, og som ikke er spurgt, siden showet sidst blev sendt til produktionen. Hver freelancer MUST få præcis én mail per afsendelse med sine shows for artisten (dato, tid, venue, by, relation), svarfristen, den produktionsansvarliges valgfrie personlige tekst (højst 2000 tegn) og et link til "Mine shows" filtreret på artisten. Mailen MUST ikke indeholde honorar, breakeven eller login-oplysninger. Er der ingen at spørge, MUST "Send mail" afvises med 409. Afsendelsen MUST logges.
- **FR-008**: Mails MUST sendes efter, at afsendelsen er gemt, så en fejlet mail aldrig ruller arbejdet tilbage (som 002).
- **FR-031**: Mails til freelancere MUST bære The Bank Live's logo, og interne mails The Back Office's. Logoet MUST ligge i mailen som vedhæftet billede (ikke et link), så det vises i Outlook og offline, og hver mail vedhæfter kun sit eget logo.
- **FR-020**: En spurgt freelancer, der fjernes fra et kommende show, der ikke er aflyst, MUST få besked med næste "Send mail" for artisten, i samme mail som eventuelle nye shows. Fjernelser, der venter, MUST vises på showet og holde opgaven "Bemanding" åben. Tilføjes freelanceren igen før afsendelsen, MUST fjernelsen bortfalde.

**Freelancerens svar**

- **FR-009**: Freelancere MUST kun kunne se de shows, de er spurgt til og stadig er på. Listen MUST vise dato, tid, venue, by, artist, setup, relation, setlængde, scene, noter, svarfrist, svar og om showet er aflyst, og MUST aldrig vise honorar eller breakeven (constitution I). Den MUST kunne filtreres på artist.
- **FR-010**: Freelancere MUST kunne svare "Kan" eller "Kan ikke" for ét eller flere af deres shows i ét svar (højst 500). "Kan ikke" MUST have en begrundelse på 1–500 tegn. Et svar MUST kunne ændres. Serveren MUST afvise hele svaret, hvis et af showene ikke er freelancerens, ikke er spurgt eller er aflyst.
- **FR-011**: Svarfristen MUST være 3 arbejdsdage efter spørgsmålet, kl. 16:00 dansk tid (som 002 FR-029). En freelancer uden svar efter fristen MUST vises som "Ledig (intet svar)" (constitution I).
- **FR-012**: Et svar MUST kun gælde det seneste spørgsmål. Spørges freelanceren igen (US3 scenarie 6), står freelanceren som "Afventer svar", og det gamle svar bevares som historik. Mailen, linket og "Mine shows" MUST skelne nye shows fra shows, der er spurgt igen, og for de sidste vise hvilke felter der er ændret siden sidste spørgsmål (gammel → ny værdi), så freelanceren kan svare "Kan ikke" på grund af ændringen.

**Afvisninger**

- **FR-013**: Et svar med afvisninger MUST give én mail per artist til artistens produktionsansvarlige, med alle afviste shows fra svaret og begrundelsen, og med freelanceren som kopi og svar-til. Uden produktionsansvarlig går mailen til den ansvarlige koordinator eller administratorerne. Et svar uden afvisninger giver ingen mail.
- **FR-014**: Afvisninger MUST bevares, også når freelanceren fjernes fra showet, og MUST vises med show, begrundelse og tidspunkt på bemandingssiden og på freelancerens side hos medarbejderne.

**Opgaver**

- **FR-015**: Interne MUST have én opgave "Bemanding" per artist med shows, der skal bemandes, og som er til godkendelse, klar til afsendelse eller har en freelancer, der har afvist det seneste spørgsmål og stadig er på showet ("Find afløser"). Den ansvarlige er artistens produktionsansvarlige. Uden en er opgaven "Vælg produktionsansvarlig" hos den ansvarlige koordinator eller administratorerne. Fristen er 2 arbejdsdage efter den ældste afsendelse til produktionen, der venter.
- **FR-019**: Afvisninger, der ikke er set, MUST give én notifikation per artist som opgave, "Afvisninger: artist", med antallet af afviste shows, hos samme ansvarlige som FR-015. Fristen er 1 arbejdsdag efter den ældste afvisning, der ikke er set. Interne MUST kunne trykke "Set" for artisten, hvilket markerer præcis de viste afvisninger (show, freelancer og tidspunkt) som set med hvem og hvornår. En ny afvisning (også af det samme show) er ikke set.

**Runden og produktionen (Session 2026-12-06 (3))**

- **FR-021**: Ugens runde MUST have et syvende trin, "Send til produktion", efter "Agentrettelser i SystemOne". Hver artist i en sendt runde MUST have én af tilstandene Afventer agent, Tjekket, Ret i SystemOne (sendt videre med åbne agentrettelser), Klar til produktion og Sendt til produktion. Interne MUST kunne sende én artist videre og én artist til produktion, uanset hvor de andre er. "Send til produktion" for en artist med åbne agentrettelser MUST kræve en bekræftelse. Godkendelsen af trin 7 MUST sende alle tjekkede artister videre og til produktion og lukke runden som afsluttet.
- **FR-022**: Overblik MUST for en sendt runde vise antal artister klar til at sende videre og klar til produktion, og om alle agenter er færdige.
- **FR-023**: Når en ny uges runde åbner, MUST hver åben, sendt runde fra en tidligere uge lukkes som "Ikke løst" af systemet. Dens ændringer uden agentens godkendelse MUST sættes tilbage til godkendt og ikke sendt. Dens tjekkede ændringer, videresendte artister og åbne agentrettelser for artister, der ikke er sendt til produktion, MUST flyttes til den nye runde. En artist, der sendes til agenten igen i den nye runde, MUST sendes videre igen. Hændelsen MUST logges.
- **FR-024**: Bemandingens show-kort MUST vise setlængde, scene, noter, setup-tekst og SystemOne-status. Et show åbnet fra bemandingen MUST have en brødkrumme tilbage til bemandingen.
- **FR-026**: Showsiden MUST vise showets bemanding: om showet er sendt til produktion, hvem der godkendte freelancerne og hvornår, og for hver freelancer om den er spurgt, og hvad den har svaret med begrundelse og tidspunkt. Afvisninger fra freelancere, der er fjernet, MUST også stå der.
- **FR-025**: Interne MUST kunne skifte en freelancer på et show med en anden aktiv freelancer i ét trin. Relationen følger med og kan rettes. Skiftet MUST behandles som en fjernelse (FR-020) og en tilføjelse, hvor den nye står som "Kan" uden at blive spurgt (FR-027), og showet markeres som manuelt ændret (002 FR-054).
- **FR-027**: Interne MUST kunne registrere "Kan" for en freelancer på et show uden at spørge. En freelancer, der ikke er spurgt, regnes som spurgt, ser showet og får ingen mail om det. Svaret MUST gemmes med hvem der registrerede det, og det MUST vises.
- **FR-028**: Hver mail med shows at svare på MUST have et link med et uforudsigeligt token (32 tilfældige bytes; kun en hash gemmes), der uden login viser og kun kan besvare den freelancers shows, som freelanceren manglede at svare på, da mailen blev sendt, på tværs af artister. Et nyt link MUST erstatte freelancerens ubrugte links. Linket MUST udløbe, når svaret er registreret, og senest efter 7 dage, og forespørgsler MUST være rate-limited. Et brugt, udløbet eller erstattet link MUST bede om login. Svaret gælder alle linkets shows på én gang og behandles som FR-010 og FR-013. Mailen MUST også linke til "Mine shows".
- **FR-029**: Bemandingssiden MUST kunne filtreres i "Nye" (til godkendelse, klar til afsendelse eller find afløser), "Sendt" og "Alle" med antal, som standard "Nye", og valget MUST stå i URL'en.

- **FR-030**: Bemandingssiden MUST vise artistens masseopdatering til setuppet (002 FR-048) over listen og for hvert show, der afviger fra setuppet, hvem der kommer til og går fra, med en knap, der opdaterer showet. Et manuelt ændret show (002 FR-054) MUST springes over af masseopdateringen og vise, hvem der ændrede det hvornår; det MUST kun kunne opdateres alene efter en bekræftelse ("Overrule").

**Adgang og sikkerhed**

- **FR-016**: Kun interne MUST kunne vælge produktionsansvarlig, se bemanding, godkende og sende. Kun freelancere MUST kunne se "Mine shows" og svare, og kun for sig selv. Serveren MUST håndhæve det for hver forespørgsel.
- **FR-017**: Valg af produktionsansvarlig, godkendelse, afsendelse, svar og "Set" MUST logges som hændelser med hvem og hvornår.
- **FR-018**: Svar og afvisninger er persondata om freelanceren og MUST slettes med freelanceren (001, GDPR).

### Rettigheder

| Handling | Administrator | Medarbejder | Freelancer |
|----------|---------------|-------------|------------|
| Vælge produktionsansvarlig for en artist | Ja | Ja | Nej |
| Se bemanding, godkende freelancere og sende mail | Ja | Ja | Nej |
| Markere afvisninger som set | Ja | Ja | Nej |
| Sende en artist til produktion og godkende trin 7 | Ja | Ja | Nej |
| Skifte en freelancer på et show | Ja | Ja | Nej |
| Registrere "Kan" for en freelancer | Ja | Ja | Nej |
| Svare via mailens link (uden login) | – | – | Ja, kun mailens shows |
| Se egne shows og svare | Nej | Nej | Ja, kun egne |

### Key Entities *(include if feature involves data)*

- **Artist** (udvidet): Har højst én produktionsansvarlig (medarbejder).
- **Show** (udvidet): Hvornår det sidst blev sendt til produktionen, og hvem der godkendte freelancerne hvornår.
- **Showets freelancer** (udvidet): Hvornår freelanceren sidst blev spurgt.
- **Fjernelse**: En spurgt freelancer, der er taget af et show, og hvornår freelanceren fik besked.
- **Svar**: En freelancers svar på et show: "Kan" eller "Kan ikke", begrundelse og tidspunkt, og for en afvisning hvem der så den hvornår. Bevares, når freelanceren fjernes fra showet.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En freelancer på 10 shows for samme artist får præcis 1 mail ved én afsendelse.
- **SC-002**: En produktionsansvarlig kan godkende og sende en artists uge med 20 shows på under 5 minutter.
- **SC-003**: En freelancer kan svare på 10 shows med 3 handlinger (filtrér, vælg alle, svar).
- **SC-004**: 100 % af afvisninger har en begrundelse og står hos medarbejderne, også efter at freelanceren er fjernet fra showet.
- **SC-005**: 100 % af forsøgene på at se honorar, andre freelanceres shows eller ikke-sendte shows som freelancer, og alle forsøg på at bemande som freelancer, afvises af serveren.
- **SC-006**: 100 % af shows, der venter på bemanding, har en synlig ansvarlig og en frist.

## Assumptions

- **Svar uden login via token** (FR-028). "Mine shows" bruger stadig 001's kode på mail.
- **"Sendt videre" i runden er overdragelsen til produktionen.** Koordinatorens OK på agentens tjek og rettelser er trin 5; agentrettelser rettes i SystemOne parallelt (002, BPMN).
- **Ledig efter fristen er kun en visning.** Systemet ændrer ikke svaret og sender ingen påmindelser.
- **Uden for scope**: tourplan-PDF og weblink til band og crew (F16, F17), påmindelser, besked til freelancere om aflyste shows, honorar til freelancere og statistik over svar.
- **Sprog.** Brugerfladen og mails er på dansk.
