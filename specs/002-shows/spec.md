# Feature Specification: Shows (import, overblik og godkendelsesrunder)

**Feature Branch**: `002-shows`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: User description: "Vi skal lave næste feature med specify som er shows. Som medarbejder skal man kunne uploade en CSV/XSLX fil som en masse import. Det er vigtigt, at der ikke laver dubletter, men krydstjekkes på eksisterende shows på mere end et parameter. Det er nemlig ikke usandsynligt at et show skifter attributter i løbet af forskellige uploads. Shows skal være en lang liste med alle shows, man skal kunne åbne det enkelte show, se artist setup og hvilke freelancere som er knyttet til det show. Man skal i show listen kun filtrere på artist niveau, og på freelancer skal man kunne åbne freelanceren og se de shows som de er tilknyttet. Mellem hver upload/import sker der ændringer eller tilføjelser, de skal gemmes som nyt eller ændret. Når man har uploadet skal man trykke ok, og så skal der være en opgave fane, hvor man skal godkende tilføjelser eller ændringer, enten på en gang eller hver enkelt. Overblikket skal vise show data på en gang, ligesom tourplan-PDF'en. Hvis man vælger at ændre i nogen af dem, skal systemet huske ændringerne, og når man har godkendt alt, skal der komme en liste med alle ændringer, så man kan rette dem i SystemOne. De skal godkendes og derefter sendes videre til næste led. Om mandagen skal der være en opgave til en person (valgt i indstillinger): upload ny data, godkend, ret og godkend. Efter sidste godkendelsesrunde sendes tjek-ups til artisternes agenter (hver artist skal have en ansvarlig agent, som er en medarbejder), som skal godkende. De kan komme med rettelser direkte i systemet, og som før skal der være en liste til den ansvarlige koordinator med det, der skal rettes i SystemOne."

**Kilder**: BPMN TO-BE v4 (lanes Koordinator, Back Office, Agent, Produktionsansvarlig); testdata `The_Bank_Live_tourplan_TESTDATA.xlsx` (arket "SystemOne export"); tourplan-PDF "Ella Augusta – Band & Crew" (visuel reference for overblikket); ClickUp "{JSoN} consulting" → Funktionelle krav (F1, F3–F8, F12, F14, F15, F17, F19), Teknisk krav (T15), User Stories, Kvalitetsattributter, mødereferat og transskription 26/11.

## Clarifications

### Session 2026-12-05

- Q: Hvem i Back Office må se honorar og breakeven? → A: Alle interne (administratorer og medarbejdere). Constitution I ("honorar MUST aldrig vises for band, crew eller produktion") gælder det, der udsendes: tourplanen uden honorar til band, crew og produktion (ClickUp F17). Den kommer i udsendelsesfeaturen.
- Q: Skal en rettelse vente på, at en ny import bekræfter den? → A: Nej. En rettelse opretter en opgave til den ansvarlige koordinator om at rette i SystemOne. Når koordinatoren har rettet og trykket "OK", opdateres showet i Back Office, og der er ingen grund til at uploade et nyt udtræk.
- Q: Skal produktionen vente på, at agentens rettelser er udført i SystemOne? → A: Nej. BPMN TO-BE er source of truth: agentens rettelser opdaterer Back Office med det samme og går parallelt til koordinatoren ("Ret SystemOne") og produktionen ("Send showdata"). Constitution er opdateret til v2.3.0.
- Q: Sendes tjek-up til agenten automatisk? → A: Nej. Koordinatoren trykker på en knap, der sender til agenten (BPMN "Send mail til Agent").
- Q: Hvor kommer user stories fra? → A: De bygger på gruppens user stories i ClickUp ("Oprindelige stories (rettet)", #1–#20) og krav (F-numre). Hver story henviser til dem.

### Session 2026-12-05 (2): BPMN-tjek og oprydning i UI

- Q: Følger implementeringen BPMN TO-BE? → A: I hovedtræk. Fem afvigelser rettes:
  - Mandagsopgaven lukkede ved første afsendelse.
  - Den kunne ikke lukke som "Ajourført", mens agenttrin fra tidligere runder var åbne.
  - Den kunne være overskredet fra start.
  - En afvist agentrettelse nåede ikke tilbage til agenten.
  - Trinene stod i rækkefølgen "godkend → ret".
- Q: Hvordan skal mandagsopgaven fungere? → A: Som en pipeline, "Ugens runde". Hvert trin skal godkendes, og administratorerne kan følge processen.
- Q: Skal agentens rettelser sende en meddelelse til koordinatoren? → A: Ja, en intern mail, som BPMN "Send meddelelse med rettelser" siger. Opgaven findes også i runden. (Valgt ud fra BPMN, fordi spørgsmålet ikke blev besvaret.)
- Q: Må oprydningen ændre udtrykket? → A: Nej. Den skal give læsbarhed og bedre UX uden at fjerne designsjælen, som er The Bank Live-identiteten.
- Q: Hvad gør UI'et rodet? → A: Alle data vises på én gang, og alt er lige vigtigt.
  - 184 shows og 368 knapper står på én side.
  - "Ret felter" folder hele rækken ud.
  - Showlisten er ca. 85 px per show.
  - Opgaver står to gange.
  - Overblikket er tomt.
  - Der er ingen fast retning gennem processen.

  Løsningen: én fast pipeline, gennemgang per artist, ét felt ad gangen i et sidepanel, en kompakt liste og ét primært valg per side.
- Q: Hvordan skal ændringer laves? → A: Efter hvor ofte de sker.
  - Hyppige ændringer i et flow (rette et felt, mens mange shows godkendes) laves hurtigt i et sidepanel, så konteksten bevares, og med tastaturgenveje.
  - Sjældne og tunge ændringer (artist, freelancer) får sin egen redigeringsside med URL i stedet for en klassisk popup-modal.
  - Shows rettes altid i sidepanelet og kun i ugerunden (gennemgang og tjek-up), fordi det bevarer overblikket ved masse-godkendelse efter upload, og fordi en rettelse uden for runden ville ændre et show, ingen gennemgår. Showsiden er kun til at læse.
  - Generelt skal brugerfladen følge faste enterprise-konventioner.

### Session 2026-12-05 (3): UI-rettelser og enterprise-funktioner

- Q: Skal man kunne se tidligere runder? → A: Ja. Alle runder kan åbnes skrivebeskyttet under "Ugens runde" → "Historik" (FR-047).
- Q: Skal Overblik vise rundens artister? → A: Nej. Overblik viser opgaver og rundens trin; artisterne står i runden (FR-038).
- Q: Hvad sker der med showenes freelancere, når der uploades en ny freelancerliste? → A: Intet. Hvert show har sin egen kopi af setuppets freelancere fra importen. Den opdateres kun med en knap per show eller per artist, eller når showet skifter setup. "Send til agenter" låser listen, men den kan stadig opdateres bagefter (FR-048).
- Q: Skal en artist med rettelser godkendes igen, når rettelserne er udført? → A: Nej. Artisten godkendes i trin 2, også med rettelser. Trin 3 er kun "Ret i SystemOne", så der er ingen dobbelt godkendelse (FR-015, FR-032).
- Q: Hvem får tjek-up'en, når artisten ikke har en agent? → A: Ingen. Den står "uden agent", og koordinatoren har opgaven "Vælg agent". Når en agent vælges, får agenten mailen (FR-025).
- Q: Skal én agent, der ikke svarer, holde de andre artister tilbage? → A: Nej. Koordinatoren kan sende en tjekket artist videre alene (FR-049).
- Q: Kan agenten se og rette sine godkendelser? → A: Ja, indtil koordinatoren har sendt artisten videre (FR-050).
- Q: Skal en rettelse vente på, at den er udført i SystemOne? → A: Nej. Alle rettelser står på showet i Back Office, så snart de er foreslået, og går parallelt til koordinatoren, som retter SystemOne. Åbne rettelser holder derfor ingen artist tilbage. Constitution I er ændret (v3.0.0) (FR-018, FR-021, FR-022, FR-024).
- Q: Kan man ændre freelancerne på et enkelt show? → A: Ja, tilføje og fjerne. Et manuelt ændret show må ikke masseopdateres fra artisten; artistsiden viser antallet med et link til et filter på showlisten (FR-054).
- Q: Hvordan skal gennemgang, rettelser og tjek-up fokuseres? → A: Listen viser kun det, der er ændret, panelet viser resten, artist og setup vælges i en dropdown, og agenten ser sin fremdrift (FR-051, FR-052). Menuen grupperes i Arbejde, Data og Administration (FR-053).

### Session 2026-12-11: Efterdokumentation af runde-og-ui

Byggedes 05.12 i branchen `runde-og-ui` (PR #5) efter feedback fra en klikgennemgang, uden at spec'en blev opdateret først. Kravene er skrevet ind her bagefter ud fra koden, så spec og kode stemmer.

- Q: Hvad sker der, når der uploades et nyt udtræk, mens ugens runde er i gang? → A: Runden er låst, så snart trin 1 er godkendt. Et nyt udtræk kræver, at koordinatoren vælger "Start ugens runde forfra", som nulstiller trin 1–3 og godkendelserne, der ikke er sendt. Det, der er sendt til agenter, kører videre (FR-055).
- Q: Hvordan kommer et show med, som koordinatoren ved findes, men som mangler i udtrækket? → A: Koordinatoren melder det som et "Manglende show" under "Ret i SystemOne". Back Office opretter ikke showet (constitution I); en åben melding lader et nyt udtræk opdatere den låste runde uden at starte forfra, og importen lukker meldingen, når showet kommer (FR-056).
- Q: Kan et show importeres uden at blive sendt ud? → A: Ja. Ved importen kan hvert show tages ud af runden ("Med i ugens runde"). Det importeres som altid, men står "Sendes ikke ud" og kan tages med igen på showsiden (FR-057).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Koordinator importerer shows uden dubletter (Priority: P1)

**Som** koordinator **vil jeg** uploade SystemOnes udtræk og få nye og ændrede shows vist uden dubletter, **så** jeg ikke renser Excel hver gang eller starter godkendelsesloopet forfra. (ClickUp #10, #12, F1, F6)

Koordinatoren trækker et udtræk af shows fra SystemOne (.xlsx eller .csv) og uploader det i Back Office. Systemet sammenligner hver række med de shows, der allerede findes, og viser en forhåndsvisning:

- nye shows
- ændrede shows med de felter, der er ændret (gammel og ny værdi)
- shows, der ikke længere er i udtrækket ("mangler i SystemOne")
- rækker, der ligner et eksisterende show, men ikke sikkert nok til at blive matchet automatisk ("muligt match"), hvor koordinatoren vælger
- ugyldige rækker med rækkenummer og grund

Koordinatoren trykker "OK". Showdata opdateres med det samme, fordi SystemOne er sandheden, og hver ændring gemmes som "Ny", "Ændret" eller "Mangler i SystemOne" og venter på godkendelse (US3). Er der ingen ændringer, vises "Ajourført".

Et show har ikke noget id i udtrækket og kan skifte dato, tid, venue eller setup mellem to udtræk. Derfor krydstjekkes det på flere parametre, så en flyttet dato bliver til en ændring og ikke til et nyt show plus et forsvundet.

**Why this priority**: Uden showdata er der intet at vise, godkende eller sende videre. Dublettjekket er kernen: én dublet i en tourplan er en faktuel fejl (constitution I).

**Independent Test**: Upload testdatafilen. Bekræft, at alle 184 gyldige rækker bliver til nye shows. Upload samme fil igen: 0 ændringer. Flyt datoen på ét kommende show, ret tidspunktet på et andet, slet ét kommende show og tilføj én række i filen, og upload: forhåndsvisningen viser præcis 2 ændrede, 1 mangler og 1 nyt, og der findes ingen dubletter efter "OK".

**Acceptance Scenarios**:

1. **Given** en gyldig fil, **When** den uploades, **Then** vises forhåndsvisningen, og ingen data er ændret.
2. **Given** en forhåndsvisning uden ugyldige rækker og uden uafgjorte "mulige match", **When** koordinatoren trykker "OK", **Then** oprettes og opdateres shows i én samlet ændring, og hver ændring gemmes som afventende godkendelse.
3. **Given** et eksisterende show, **When** samme show kommer med ny dato, men samme setup, venue og by, **Then** matches det som "Ændret" med den gamle og nye dato, og der oprettes ikke et nyt show.
4. **Given** to shows for samme setup samme dag på forskellige venues (fx Heden Live og Trekanten), **When** filen uploades igen, **Then** matches hver række med sit eget show.
5. **Given** en række, der kun ligner et eksisterende show på to parametre (fx et show, der har skiftet både dato og venue i samme by), **When** forhåndsvisningen vises, **Then** står den som "muligt match", og koordinatoren skal vælge showet eller "nyt show", før "OK" er muligt.
6. **Given** et kommende show, der ikke står i den nye fil, **When** filen godkendes, **Then** markeres showet "Mangler i SystemOne", men det slettes ikke.
7. **Given** en fil med ugyldige rækker (fx manglende Artist, ugyldig dato, slutdato før startdato, honorar der ikke er et tal, Artist uden " - "), **When** den uploades, **Then** vises rækkerne med nummer og grund, og "OK" er ikke muligt, før filen er rettet.
8. **Given** en fil, der ikke er .xlsx eller .csv, er større end 2 MB eller mangler en af kolonnerne, **When** den uploades, **Then** afvises den med en forklarende besked.
9. **Given** data ændres af en anden mellem forhåndsvisning og "OK", **When** koordinatoren trykker "OK", **Then** afvises det, og koordinatoren bedes uploade igen.
10. **Given** et show fra marts på Vega, der ikke længere står i udtrækket, **When** et nyt show på Vega i november importeres, **Then** matches det ikke med marts-showet, og der oprettes et nyt show.
11. **Given** to kommende shows for samme setup på samme venue (10/3 og 10/4), **When** 10/4 flyttes til 12/4, **Then** matches 10/3 uændret og 12/4 som en ændring af 10/4, uanset rækkefølgen i filen.

---

### User Story 2 - Medarbejder ser shows, showdetaljer og en freelancers shows (Priority: P2)

**Som** medarbejder **vil jeg** se alle shows og hvilket setup og hvilke freelancere, hvert show vedrører, **så** jeg ved, hvem et show berører, uden at slå op i SystemOne. (ClickUp F5)

En medarbejder åbner "Shows" og ser én lang liste med alle shows i datoorden. Listen kan kun filtreres på artist. Hvert show viser dag, dato, tid, venue, by, artist, setup og status, og om det er "Ny", "Ændret" eller "Mangler i SystemOne".

Medarbejderen åbner et show og ser alle showets oplysninger, inklusive honorar, artistens setup, setup-teksten fra SystemOne (fx "Solo - Laurits er med"), artistens ansvarlige agent og showets freelancere med deres relation (fx "Trommeslager"). Freelancerne er kopieret fra setuppet, da showet blev importeret (FR-048). Afventende ændringer og rettelser vises med gammel og ny værdi.

Under "Freelancere" kan medarbejderen åbne en freelancer og se de shows, freelanceren er knyttet til via sine setups.

**Why this priority**: Overblikket er det, medarbejderne arbejder ud fra hver dag, og det kan demonstreres, så snart US1 findes.

**Independent Test**: Importér testdata. Filtrér på "Ella August" og bekræft, at kun Ella Augusts shows (Band, Solo og Duo) vises. Åbn "Heden Live" og se setuppet "Band" med dets freelancere. Åbn en freelancer fra "Ella August - Band" og se de samme shows.

**Acceptance Scenarios**:

1. **Given** importerede shows, **When** medarbejderen åbner "Shows", **Then** vises alle shows sorteret efter startdato og tid.
2. **Given** listen, **When** medarbejderen vælger en artist, **Then** vises kun shows for den artists setups. Der findes ingen andre filtre.
3. **Given** et show, **When** medarbejderen åbner det, **Then** vises showets data, setup, setup-tekst, agent, freelancere med relation, afventende ændringer og rettelser.
4. **Given** en freelancer i to setups, **When** medarbejderen åbner freelanceren, **Then** vises shows fra begge setups i datoorden.
5. **Given** en freelancer, **When** freelanceren forsøger at se listen, et show eller en anden freelancers shows (også ved at kalde systemet direkte), **Then** afvises forespørgslen.

---

### User Story 3 - Koordinator gennemgår ugens ændringer artist for artist (Priority: P3)

**Som** koordinator **vil jeg** gennemgå ugens ændringer én artist ad gangen og godkende hver artist med ét valg, **så** jeg undgår at printe tourplaner og ikke drukner i hele ugens data på én gang. (ClickUp #11, #12, F8)

Gennemgangen er trin 2 i ugens runde (US6). Til venstre står en liste over artister med ændringer: navn, antal nye, ændrede og manglende shows samt status (afventer, godkendt) og antal åbne rettelser. Til højre vises den valgte artists shows i tourplanformatet:
- Ændrede shows viser kun de ændrede felter som "Tid 20.00 → 21.00".
- Nye shows er markeret "Ny".
- Manglende shows er markeret "Mangler i SystemOne".

Finder koordinatoren en fejl, åbner et klik på showet et panel, hvor ét felt rettes ad gangen med værdien fra SystemOne ved siden af. Det gemmes som en rettelse (US4). Rettelsen står på showet med det samme. Koordinatoren godkender derefter hele artisten med ét valg, også når der er rettelser, fordi de udføres i SystemOne i næste trin. Der er ingen godkendelsesknapper per række.

**Why this priority**: Godkendelsen er koordinatorens kvalitetstjek og erstatter print og manuel gennemlæsning.

**Independent Test**: Importér testdata. Bekræft, at gennemgangen viser 10 artister, og at kun én artists shows vises ad gangen. Godkend "Saveus" med ét valg. Ret ét felt hos "Ella August" i panelet, og bekræft, at showet straks har den rettede værdi, og at Ella August kan godkendes og sendes til agenten, før rettelsen er udført i SystemOne (US4).

**Acceptance Scenarios**:

1. **Given** afventende ændringer, **When** koordinatoren åbner gennemgangen, **Then** vises en artistliste med tællere og status, og kun den valgte artists shows vises.
2. **Given** en artist uden åbne koordinatorrettelser, **When** koordinatoren godkender artisten, **Then** godkendes præcis de viste ændringer, og det registreres, hvem og hvornår.
3. **Given** en artist med en åben koordinatorrettelse, **When** koordinatoren godkender artisten, **Then** godkendes ændringerne, og artisten er klar til agenten. Rettelsen står på showet og rettes i SystemOne i trin 3.
4. **Given** et show, **When** koordinatoren klikker på det, **Then** åbner et panel med showets felter, hvor ét felt ad gangen kan rettes, og værdien fra SystemOne står ved siden af.
5. **Given** et ændret show, der ændres igen af en ny import, før det er godkendt, **When** gennemgangen vises, **Then** står showet én gang med den oprindelige godkendte værdi som gammel og den nyeste værdi som ny.
6. **Given** et ændret show, der ændres tilbage til den godkendte værdi af en ny import, **When** gennemgangen vises, **Then** er ændringen væk.

---

### User Story 4 - Rettelser bliver til en opgave om at rette SystemOne (Priority: P4)

**Som** koordinator **vil jeg** have alle rettelser samlet i én opgave og rette data ét sted (SystemOne), **så** jeg ikke retter det samme to gange, og fejlen ikke kommer igen ved næste udtræk. (ClickUp #10, F3, F4)

Når koordinatoren eller agenten retter et felt på et show, gemmes rettelsen med showet, feltet, værdien fra SystemOne, den rettede værdi og hvem der rettede. Den ansvarlige koordinator får en opgave "Ret i SystemOne" med alle åbne rettelser. Alle rettelser opdaterer showet i Back Office med det samme og vises ved siden af værdien fra SystemOne, indtil de er udført (BPMN "Lav rettelser i Back office"), se US5.

Koordinatoren retter i SystemOne, markerer rettelsen (eller alle) som rettet og trykker "OK". Så opdateres showet i Back Office til den rettede værdi, hvis det ikke allerede er sket, og rettelsen lukkes. Der skal ikke uploades et nyt udtræk. Giver en senere import en anden værdi, vises det som en almindelig ændring. Så bliver en rettelse, der ikke kom ind i SystemOne, fanget.

**Why this priority**: Rettelser skal laves i SystemOne, ellers kommer fejlen igen ved næste udtræk (constitution I, ClickUp F3 og F4). At kræve en ny upload for at lukke en rettelse ville være spildt arbejde (ClickUp #12).

**Independent Test**: Ret tidspunktet på ét show, og bekræft, at den ansvarlige koordinator har en "Ret i SystemOne"-opgave med rettelsen. Markér den som rettet, og tryk "OK": showet viser det rettede tidspunkt, og opgaven er løst uden ny upload. Upload et udtræk med det rettede tidspunkt: 0 ændringer. Upload et med det gamle: én ændring, der afventer koordinatoren.

**Acceptance Scenarios**:

1. **Given** et show i koordinatorens overblik, **When** koordinatoren retter et felt, **Then** gemmes en rettelse, showet får den rettede værdi med det samme, og den ansvarlige koordinator har en åben "Ret i SystemOne"-opgave med rettelsen (FR-018).
2. **Given** åbne rettelser, **When** koordinatoren åbner "Ret i SystemOne", **Then** vises listen med show, felt, værdi i SystemOne, rettet værdi og hvem der rettede.
3. **Given** en åben rettelse, **When** koordinatoren markerer den som rettet i SystemOne og trykker "OK", **Then** opdateres showet til den rettede værdi, rettelsen lukkes, og der kræves ingen ny upload.
4. **Given** en lukket rettelse, **When** en senere import indeholder den rettede værdi, **Then** giver det ingen ændring. Indeholder importen en anden værdi, vises den som en ændring, der afventer koordinatoren.
5. **Given** en artist med ændringer, der stadig afventer koordinatoren, **When** koordinatoren trykker "Send til agenter", **Then** sendes kun de andre klare artister, og artisten venter.
6. **Given** en åben rettelse, som koordinatoren er uenig i, **When** koordinatoren afviser den med en begrundelse, **Then** lukkes rettelsen, og den blokerer ikke længere.

---

### User Story 5 - Agenten tjekker sin artists shows (Priority: P5)

**Som** agent **vil jeg** have, at nye oplysninger fra mine dialoger (dato, scene, tid) bliver fanget og afstemt mod SystemOne, **så** tourplanen er korrekt, uden at jeg skal gennemlæse en udskrift. (ClickUp #4, #5)

Hver artist har en ansvarlig agent, som er en medarbejder. Den vælges på artistsiden.

Når koordinatoren har godkendt alle ændringer og markeret alle sine rettelser som rettet i SystemOne, trykker koordinatoren "Send til agenter". Artister, der endnu ikke er klar, venter uden at blokere de andre. Hver agent får en tjek-up-opgave i "Opgaver" og en mail med link for hver artist med godkendte ændringer. Opgaven viser samme tourplanoverblik for artisten. Agenten godkender showene, enkeltvis eller alle, og kan rette felter direkte. Rettelserne gemmes som i US4.

Agentens rettelser opdaterer showet i Back Office med det samme og havner i den ansvarlige koordinators "Ret i SystemOne"-opgave. Når agenten har godkendt showene, er de "Godkendt" og klar til næste led (udsendelse til band og crew, som kommer i en senere feature). Koordinatoren retter SystemOne parallelt, så produktionen ikke venter på det (BPMN TO-BE, parallel gateway efter "Lav rettelser i Back office").

**Why this priority**: Agentens tjek er det sidste kvalitetstjek før udsendelse, men kræver US1–US4.

**Independent Test**: Sæt en agent på "Ella August". Importér, godkend alt som koordinator, og send. Bekræft, at agenten har én opgave for Ella August og en mail. Log ind som agent, ret ét felt og godkend alt. Bekræft, at koordinatorens "Ret i SystemOne"-opgave har rettelsen, og at showene er "Godkendt", før rettelsen er markeret som rettet.

**Acceptance Scenarios**:

1. **Given** en artist, **When** en medarbejder vælger en agent på artistsiden, **Then** er den medarbejder ansvarlig for artisten. En artist har højst én agent.
2. **Given** alle ændringer er godkendt, **When** koordinatoren trykker "Send til agenter", **Then** får hver artists agent én opgave og én mail per artist med godkendte ændringer.
3. **Given** en artist uden agent, **When** der sendes til agenter, **Then** sendes ingen mail, tjek-up'en står "uden agent", og den ansvarlige koordinator får opgaven "Vælg agent". Når en agent vælges, får agenten tjek-up-mailen.
4. **Given** en agentopgave, **When** agenten godkender et show eller alle, **Then** registreres det med hvem og hvornår.
5. **Given** agenten har rettet et felt i sin tjek-up, **When** rettelsen gemmes, **Then** viser showet den rettede værdi med det samme, og rettelsen står i den ansvarlige koordinators "Ret i SystemOne"-opgave.
6. **Given** en anden medarbejder end agenten, **When** medarbejderen åbner og godkender agentens opgave (fx fordi agenten er syg), **Then** er det tilladt, og det registreres, hvem der godkendte.
7. **Given** en ændring, der afventer agenten, **When** en ny import ændrer feltet igen, **Then** går ændringen tilbage til koordinatoren og forsvinder fra agentens tjek-up.
8. **Given** et show markeret "Mangler i SystemOne", **When** agenten godkender det, **Then** får showet status "Aflyst" og bliver aldrig "Godkendt".
9. **Given** agenten har godkendt alle shows, men koordinatoren har endnu ikke rettet agentens rettelser i SystemOne, **When** showene vises, **Then** er de "Godkendt" og klar til næste led.
10. **Given** en åben rettelse fra agenten, **When** en import stadig indeholder den gamle værdi fra SystemOne, **Then** forbliver showets rettede værdi, og der oprettes ingen ændring for feltet.
11. **Given** at agenten afslutter sin tjek-up med rettelser, **When** den sidste ændring godkendes, **Then** får den ansvarlige koordinator én intern mail med rettelserne.
12. **Given** en agentrettelse, som koordinatoren afviser, **When** afvisningen gemmes, **Then** får showet værdien fra SystemOne igen, og feltet står igen i agentens tjek-up.

---

### User Story 6 - Ugens runde som pipeline, som administratorer kan følge (Priority: P6)

**Som** koordinator **vil jeg** have én fast proces fra upload til afsluttet runde, hvor hvert trin godkendes, **så** jeg altid ved, hvad der er næste skridt, og ingen trin bliver glemt. **Som** administrator **vil jeg** kunne følge rundens fremdrift, **så** jeg kan gribe ind, hvis noget hænger. (ClickUp #1, #2, #15, #16, F7, F14, F15)

En administrator vælger under "Indstillinger" den ansvarlige koordinator. Hver mandag kl. 07 åbner en ny runde, "Ugens runde". En runde åbner også, når nogen importerer, og der ikke er en åben runde. Runden følger BPMN TO-BE med seks trin i fast rækkefølge:

1. **Upload udtræk**: afsluttes af importens "OK". Giver importen ingen ændringer, og venter intet på koordinatoren, lukkes runden som "Ajourført" (BPMN: "Er der ændringer? Nej").
2. **Gennemgå ændringer**: hver artist er enten godkendt eller har registrerede rettelser (US3).
3. **Ret i SystemOne**: koordinatorens rettelser er markeret "Rettet i SystemOne" (BPMN: "Ret SystemOne og Back Office"). Artisterne er allerede godkendt i trin 2, så der er ingen ny godkendelse.
4. **Send til agenter**: koordinatoren trykker "Send til agenter" (BPMN: "Send mail til Agent").
5. **Agenternes tjek-up**: alle tjek-ups fra runden er godkendt af agenterne. Status vises per artist med frist. Koordinatoren kan sende en tjekket artist videre uden at vente på de andre. Godkendelsen af trinnet sender resten videre.
6. **Agentrettelser i SystemOne**: rundens agentrettelser er rettet i SystemOne (BPMN: "Send meddelelse med rettelser" → "Ret SystemOne" → "SystemOne opdateret"). Runden er derefter afsluttet.

Et trin kan først godkendes, når dets betingelse er opfyldt, og det næste trin åbner først, når det forrige er godkendt. Hver godkendelse gemmes med hvem og hvornår. Overblikket viser den åbne runde med trin, ansvarlig, frister og status per artist, så administratorer kan følge med. Har koordinatoren ikke tid, kan runden springes over indtil trin 4. Ændringerne venter så og indgår i næste runde.

**Why this priority**: Runden er den faste retning gennem hele processen (BPMN "Mandags check-up"). Den kommer sidst, fordi den samler de andre historier.

**Independent Test**: Vælg en koordinator. Simulér en mandag, og bekræft én åben runde på trin 1. Importér og bekræft trin 2. Godkend alle artister, og bekræft, at trin 2 kan godkendes, men trin 4 ikke kan, før trin 3 er godkendt. Send, lad agenten godkende, og bekræft, at runden først er afsluttet efter trin 6. Bekræft, at Overblik viser trinene og hvem der godkendte dem.

**Acceptance Scenarios**:

1. **Given** en valgt koordinator og ingen åben runde, **When** det bliver mandag kl. 07, **Then** åbner én runde på trin 1 med koordinatoren som ansvarlig.
2. **Given** ingen åben runde, **When** nogen importerer en tirsdag, **Then** åbner en runde, og trin 1 er afsluttet.
3. **Given** en import uden ændringer, hvor intet venter på koordinatoren, **When** "OK" trykkes, **Then** lukkes runden som "Ajourført", også selvom tjek-ups eller agentrettelser fra tidligere runder stadig er åbne.
4. **Given** et trin, hvis betingelse ikke er opfyldt, **When** koordinatoren vil godkende trinnet, **Then** er det ikke muligt, og det vises, hvad der mangler.
5. **Given** at trin 4 er godkendt, **When** kun nogle agenter har godkendt deres tjek-up, **Then** står runden på trin 5 med status per artist, og den lukkes ikke.
6. **Given** en runde fra sidste uge før trin 4, **When** det bliver mandag igen, **Then** åbner der ikke en ny. Den fortsætter og vises som overskredet. Er sidste uges runde på trin 5–6, åbner en ny runde, og den gamle kører videre som opfølgning.
7. **Given** en runde før trin 4, **When** koordinatoren springer den over, **Then** lukkes den som "Sprunget over", og afventende ændringer indgår i næste runde.
8. **Given** en administrator, **When** administratoren åbner Overblik, **Then** vises den åbne runde med trin, hvem der godkendte hvert trin og hvornår, frister og status per artist.
9. **Given** en almindelig medarbejder, **When** medarbejderen forsøger at ændre den ansvarlige koordinator, **Then** afvises det.

### Edge Cases

- En import efter trin 4. Nye ændringer venter på koordinatoren og indgår i næste runde. Den åbne runde kører videre med de allerede sendte tjek-ups.
- En agent godkender aldrig sin tjek-up. Trin 5 står med en overskredet frist hos agenten og vises på Overblik, så administratoren kan gribe ind. En kollega kan godkende på agentens vegne (US5).
- Runden åbner en fredag. Fristen for trin 1–4 er mandag kl. 16:00, 1 arbejdsdag efter åbningen.
- Samme setup har to shows samme dag på samme venue (fx eftermiddag og aften). Tidspunktet afgør, hvilket show en række matcher. Kan det stadig ikke afgøres, vises rækken som "muligt match".
- To rækker i samme fil ligner det samme eksisterende show lige godt. Ingen af dem matches automatisk. Begge vises som mulige match, og koordinatoren vælger. Et eksisterende show matches aldrig af to rækker.
- Et show skifter setup inden for samme artist (fx fra "Band" til "Duo"). Hvis dato, venue og by er de samme, er det en ændring af setup, ikke et nyt show.
- Artist-kolonnen indeholder et SystemOne-navn, der ikke findes som setup. Artisten og setuppet oprettes og vises som nye i forhåndsvisningen, ligesom ved artistimporten. Den nye artist har ingen agent (US5, scenarie 3).
- Et show, der står som "Mangler i SystemOne" eller "Aflyst", kommer tilbage i et senere udtræk. Det matches som det samme show og får ændringen "Tilbage i SystemOne", som skal godkendes.
- Et udtræk indeholder kun én artist. Alle andre artisters kommende shows ville blive markeret som manglende, så forhåndsvisningen advarer (FR-005), og koordinatoren kan lade være med at trykke "OK".
- Artist-kolonnen er "ella august - Band" i stedet for "Ella August - Band". Rækken er ugyldig (FR-004), så der ikke opstår en dublet af artisten.
- Shows med en startdato før i dag, som ikke står i udtrækket, markeres ikke som manglende, fordi udtrækket kun indeholder kommende shows.
- Tomme rækker (fx sidste række i testdata) ignoreres.
- Slutdato mangler. Showet er en enkelt dag.
- Flerdagsshows (fx øvedage 20.04–23.04) vises som "Flere dage" med datointerval, som i tourplanen.
- Tidspunkt er fri tekst i SystemOne ("TBC", "ca. 20:15", "09.00 - 18.00", "Middag"). Det gemmes og vises, som det står.
- En ny import ændrer et felt, der har en åben rettelse, til en tredje værdi. Rettelsen forbliver åben og viser den nye værdi fra SystemOne.
- Agenten deaktiveres. Artisten har så ingen agent. Nye tjek-ups står "uden agent", og koordinatoren har opgaven "Vælg agent". Åbne opgaver kan godkendes af enhver medarbejder.
- Der er ikke valgt nogen ansvarlig koordinator. Runden åbner alligevel med administratorerne som ansvarlige. Trin 4 kan ikke godkendes, før en koordinator er valgt, og administratorerne ser en advarsel.
- Ny import, mens agenterne har opgaver. Nye ændringer afventer koordinatoren og indgår i næste afsendelse. Ændres et felt, som agenten ikke har godkendt endnu, går det tilbage til koordinatoren (FR-014), så agenten aldrig godkender en forældet værdi.
- En rettelse er forkert, eller agenten og koordinatoren er uenige. Den afvises med en begrundelse (FR-019) og hænger ikke.
- Koordinatoren er uenig i en agentrettelse, som allerede står på showet. Den afvises med en begrundelse, og showet får værdien fra SystemOne igen (FR-019).
- En import indeholder allerede den rettede værdi, før koordinatoren har bekræftet rettelsen (nogen har rettet i SystemOne). Rettelsen lukkes automatisk.
- Et udtræk uploades, mens ugens runde er låst, og der er intet åbent manglende show. Importen afvises (409) med besked om at starte runden forfra.
- Et show tages med i runden igen, efter trin 2 er godkendt. Har showet ændringer, går runden tilbage til trin 2.

## Requirements *(mandatory)*

### Functional Requirements

**Import af shows**

- **FR-001**: Interne MUST kunne uploade ét udtræk af shows som .xlsx eller .csv på højst 2 MB med kolonnerne Venue, By, Start Dato, Slut Dato, Tidspunkt, Setlængde, Artist, Setup, Noter, Scene, Status, Honorar, Breakeven, Valuta og Synlighed. Rækkefølge og store og små bogstaver i kolonnenavne er ligegyldige. Filtypen MUST kontrolleres ud fra indholdet.
- **FR-002**: Showimporten MUST ligge i samme udskiftelige importmodul som resten af showdata, så upload senere kan erstattes af SystemOnes API uden ændringer i resten af systemet (constitution I).
- **FR-003**: En række MUST være ugyldig, hvis Artist mangler eller ikke har formen "Artist - Setup", Start Dato mangler eller ikke er en dato, Slut Dato er før Start Dato, eller Honorar eller Breakeven ikke er et ikke-negativt tal. Tal accepteres i dansk format (fx "42.500" eller "42500,00"), og en tom celle betyder 0. Tomme rækker MUST ignoreres.
- **FR-004**: Artist-kolonnen MUST matches mod setuppets SystemOne-navn præcis som i feature 001 (FR-030: kun mellemrum før og efter fjernes). Afviger SystemOne-navnet eller artistnavnet kun i store og små bogstaver fra et eksisterende, MUST rækken være ugyldig, så der ikke opstår dubletter. Ellers MUST ukendte SystemOne-navne oprette artist og setup ved "OK" og vises som nye i forhåndsvisningen.
- **FR-005**: Upload MUST først give en forhåndsvisning uden at ændre data. Den viser nye shows, ændrede shows med ændrede felter (gammel og ny værdi), shows der mangler i SystemOne, shows der er tilbage i SystemOne, mulige match og ugyldige rækker med rækkenummer og grund. Ville mere end 10 % af de kommende shows blive markeret som manglende, MUST forhåndsvisningen advare om, at udtrækket måske ikke er fuldt.
- **FR-006**: "OK" MUST kun være muligt uden ugyldige rækker og uden uafgjorte mulige match. Hele importen MUST gennemføres i én transaktion. Har data ændret sig siden forhåndsvisningen, MUST "OK" afvises.

**Dublettjek (matching)**

- **FR-007**: En række MUST sammenlignes med eksisterende shows for samme artist på fire parametre: setup (SystemOne-navn), startdato, venue og by. Venue og by sammenlignes uden hensyn til store og små bogstaver og mellemrum før og efter. Kandidater er shows, der endnu ikke er matchet i importen, og som har startdato i dag eller senere eller samme startdato som rækken.
- **FR-008**: Matching MUST give samme resultat uanset rækkefølgen i filen. Rækker og kandidater parres i trin, og hvert trin kun blandt dem, der ikke er parret endnu: (1) alle 4 parametre og samme tidspunkt ens, (2) alle 4 ens, (3) 3 af 4 ens. Et par dannes kun automatisk, når rækken og showet entydigt peger på hinanden i trinnet. Ellers bliver de mulige match.
- **FR-009**: Efter den automatiske matching MUST en umatchet række og et umatchet kandidatshow med mindst 2 af de 4 parametre ens vises som "muligt match". Koordinatoren MUST for hver række vælge ét af de foreslåede shows eller "nyt show".
- **FR-010**: Et eksisterende show MUST højst matches af én række per import. Importen MUST aldrig oprette to shows for samme række.
- **FR-011**: Et matchet show, hvor mindst ét felt er ændret, MUST opdateres med de nye værdier og have en afventende ændring per ændret felt med gammel og ny værdi. Et uændret show MUST ikke give en ændring.
- **FR-012**: Et kommende show (startdato i dag eller senere), som ikke matches af nogen række, MUST markeres "Mangler i SystemOne" som en afventende ændring. Aflyste shows markeres ikke igen. Matches et show med en ikke-agentgodkendt "Mangler", slettes ændringen, og showet er til stede igen. Matches et aflyst show, MUST det få ændringen "Tilbage i SystemOne". Shows MUST aldrig slettes af importen.

**Ændringer og godkendelse**

- **FR-013**: Hver ændring MUST have en type (Ny, Ændret, Mangler i SystemOne eller Tilbage i SystemOne) og en status. Status går fra "afventer koordinator" til "afventer agent", når koordinatoren godkender, og til "godkendt", når agenten godkender.
- **FR-014**: Ændres et felt igen før endelig godkendelse, MUST der fortsat kun være én ændring for feltet, med den senest godkendte værdi som gammel. Ændringen MUST sættes tilbage til "afventer koordinator", også hvis den afventede agenten, og fjernes fra agentens åbne tjek-up. Ændres feltet tilbage til den godkendte værdi, MUST ændringen forsvinde. Har showet en afventende "Ny" eller "Tilbage i SystemOne", indgår feltændringer i den og giver ingen særskilt ændring.
- **FR-015**: Koordinatoren MUST kunne godkende ændringer for én artist ad gangen med ét valg (US3), også når artisten har åbne koordinatorrettelser. Rettelserne udføres i trin 3 uden ny godkendelse, og artisten sendes først til agenten, når de er udført (FR-024). Agenten MUST kunne godkende ét show eller alle i sin tjek-up.
- **FR-016**: Hver godkendelse MUST registreres med hvem og hvornår.
- **FR-017**: Gennemgang og tjek-up MUST vise én artist ad gangen i tourplanformatet: DAG (ugedag eller "Flere dage"), DATO (dato eller interval), TID, VENUE, BY, SETUP (setlængde og setup-tekst), NOTER (noter og scene), STATUS og HONORAR (en streg i stedet for 0, jf. ClickUp F19). Ændrede shows MUST vise de ændrede felter som "felt: gammel → ny". Nye og manglende shows MUST være markeret.

**Rettelser til SystemOne**

- **FR-018**: Koordinatoren og agenten MUST kunne rette ethvert felt på et show. Det gemmes som en rettelse med show, felt, seneste værdi fra SystemOne, rettet værdi, hvem og hvornår, og showet MUST opdateres med det samme (BPMN "Lav rettelser i Back office"). En rettelse lavet i en tjek-up er en agentrettelse, og serveren MUST afvise den, hvis showet ikke er i en åben tjek-up. Alle andre rettelser er koordinatorrettelser. Constitution I (v3.0.0).
- **FR-019**: Der MUST højst være én åben rettelse per show og felt. En ny rettelse af samme felt erstatter den gamle. Interne MUST kunne afvise en rettelse med en begrundelse. En afvist rettelse lukkes. En afvist agentrettelse MUST sætte showet tilbage til værdien fra SystemOne og sende feltet tilbage til agentens tjek-up som en ændring, så produktionen aldrig får en værdi, agenten ikke har set.
- **FR-020**: Åbne rettelser MUST samles hos den ansvarlige koordinator:
  - koordinatorens i den aktive rundes trin 3
  - agentens i den runde, tjek-up'en hørte til (trin 6)
  - alle andre (fx koordinatorrettelser lavet efter trin 3 eller uden runde) i opgaven "Ret i SystemOne"

  Hver rettelse står ét sted. Koordinatoren MUST kunne markere én eller alle som "Rettet i SystemOne" og bekræfte med "OK". Kun den ansvarlige koordinator og administratorerne MUST kunne markere rettelser som rettet eller afvise dem; serveren afviser andre. Andre medarbejdere ser listen uden handlinger.
- **FR-021**: Når koordinatoren bekræfter "Rettet i SystemOne", MUST showet i Back Office have den rettede værdi, og rettelsen lukkes uden ny import. Opdateringen giver ikke en ny ændring til godkendelse. Mens en rettelse er åben, MUST en import med den seneste værdi fra SystemOne ikke ændre feltet. Indeholder en import den rettede værdi, MUST rettelsen lukkes. Indeholder en import en tredje værdi, MUST det behandles som en almindelig ændring (FR-011). Rettelsen forbliver åben som en koordinatorrettelse, der ikke er anvendt, så agenten ser feltet igen i næste tjek-up.
- **FR-022**: Åbne rettelser MUST vises ved siden af værdien fra SystemOne på showet. Den rettede værdi gælder, fra rettelsen er foreslået.

**Agenter og tjek-up**

- **FR-023**: Hver artist MUST kunne have højst én ansvarlig agent, som er en aktiv medarbejder. Interne MUST kunne vælge og skifte agent på artistsiden.
- **FR-024**: En artist MUST være klar til agenten, når ingen af artistens ændringer afventer koordinatoren, Åbne rettelser blokerer ikke, fordi de allerede står på showet, og SystemOne rettes parallelt (BPMN). "Send til agenter" MUST sende for alle klare artister. Artister, der ikke er klar, venter uden at blokere de andre (ClickUp F14). "Send til agenter" MUST afvises, når der ikke er valgt en ansvarlig koordinator.
- **FR-025**: "Send til agenter" MUST give hver klar artist én åben tjek-up-opgave hos artistens agent og sende agenten én mail med link. Har artisten allerede en åben tjek-up, tilføjes de nye ændringer til den. Fristen regnes fra den ældste afsendelse, der endnu ikke er agentgodkendt, så nye ændringer forlænger den ikke. Artister uden agent MUST ikke sendes til nogen anden: tjek-up'en står "uden agent", ingen mail sendes, og den ansvarlige koordinator har opgaven "Vælg agent" (constitution I: en synlig ansvarlig). Når en agent vælges for en artist med åben tjek-up, MUST agenten få tjek-up-mailen.
- **FR-026**: En tjek-up MUST være afsluttet, når alle dens ændringer er godkendt af agenten. Den ansvarlige koordinator MUST så få én intern mail med de agentrettelser, der ikke tidligere er sendt i en mail (BPMN "Send meddelelse med rettelser"). Ingen nye rettelser giver ingen mail. Rettelserne MUST stå i rundens trin 6.
- **FR-027**: Et show MUST være "Godkendt" (klar til næste led), når alle dets ændringer er godkendt af agenten. Åbne rettelser fra agenten blokerer ikke, fordi koordinatoren retter SystemOne parallelt (BPMN). En godkendt "Mangler i SystemOne" MUST give status "Aflyst", aldrig "Godkendt".

**Opgaver, frister og indstillinger**

- **FR-028**: Interne MUST have en fane "Opgaver" med én liste, delt i "Mine" og "Alle", hvor hver opgave står én gang og har én handling, der fører videre ("Fortsæt"). Opgavetyperne er ugens runde (koordinatoren), tjek-up per artist (agenten) og "Ret i SystemOne" for rettelser uden for en åben runde (ClickUp F12, F14).
- **FR-029**: Hver opgave og hvert trin MUST have en ansvarlig og en frist (constitution I). Frister ligger altid kl. 16:00 dansk tid:
  - Rundens trin 1–4: tirsdag i rundens uge. Åbner runden senere, er fristen 1 arbejdsdag efter åbningen, så den aldrig er overskredet fra start.
  - Tjek-up: 2 arbejdsdage efter afsendelse.
  - Trin 6 og "Ret i SystemOne": 1 arbejdsdag efter den ældste åbne rettelse.

  Er der ikke valgt en ansvarlig koordinator, er administratorerne ansvarlige for det, der ellers ville gå til koordinatoren. Overskredne frister MUST markeres med alert-farven.
- **FR-030**: Administratorer MUST kunne vælge den ansvarlige koordinator under "Indstillinger". Det MUST være en aktiv medarbejder.
- **FR-031**: Hver mandag kl. 07 (dansk tid) MUST en ny runde åbne for den ansvarlige koordinator, medmindre der allerede er en aktiv runde (en åben runde før trin 4). Så fortsætter den og vises som overskredet. Runder på trin 5–6 forhindrer ikke en ny runde, så en agent, der ikke svarer, ikke blokerer næste uge. En import uden aktiv runde MUST åbne en. Der MUST højst være én aktiv runde.
- **FR-032**: Runden MUST have de seks trin fra US6 i fast rækkefølge (udvidet til syv trin i 003 FR-021: "Send til produktion"; en sendt runde fra en tidligere uge lukkes som "Ikke løst", 003 FR-023). Et trin MUST kun kunne godkendes, når dets betingelse er opfyldt og det forrige trin er godkendt. Godkendelsen gemmes med hvem og hvornår.
  - Trin 1 godkendes af importens "OK".
  - Trin 3 ("Ret i SystemOne") kræver ingen ny godkendelse af artisterne. Det kan godkendes med åbne rettelser. De står allerede på showene og fortsætter i opgaven "Ret i SystemOne", og godkendelsen kræver en bekræftelse.
  - Trin 4 godkendes af "Send til agenter".
  - Trin 5's godkendelse sender alle tjekkede artister videre, som ikke allerede er sendt videre (FR-049).
  - En import med 0 ændringer lukker kun runden som "Ajourført", før trin 2 er godkendt, og når intet venter på koordinatoren.
  - Rundens status beregnes kun ud fra rundens egne ændringer og rettelser, så åbne agenttrin fra tidligere runder hverken blokerer "Ajourført" eller lukker runden.
  - Ændringer fra en import efter trin 4 indgår i næste runde.
- **FR-033**: Koordinatoren MUST kunne springe en runde over, indtil trin 4 er godkendt. Afventende ændringer MUST så blive og indgå i næste runde (ClickUp F7).

**Brugerflade (oprydning)**

- **FR-038**: Overblik MUST vise opgaverne, der kræver brugeren, og den åbne runde: trin, hvem der godkendte hvert trin og hvornår, frister og hvad der er næste skridt. Status per artist står i runden, ikke på Overblik. Er der ingen åben runde, vises den seneste rundes udfald.
- **FR-039**: Showlisten MUST vise ét show per linje, grupperet per måned med antal, med kolonneoverskrifter, der bliver stående ved rulning. Status vises som et lille mærke. Et klik på linjen åbner showet. Listen kan filtreres på artist og på shows med manuelt ændrede freelancere (FR-054).
- **FR-040**: Showsiden MUST gruppere felterne i "Hvornår og hvor", "Optræden", "Økonomi" og "SystemOne", vise freelancere kompakt og kun vise ændringer og rettelser, når der er nogen.
- **FR-041**: Rettelser MUST laves i et panel per show, ét felt ad gangen, med værdien fra SystemOne ved siden af. Rækker i tabeller MUST ikke folde sig ud til redigering.
- **FR-042**: Importens forhåndsvisning MUST vise tællere og ændringerne grupperet per artist, sammenfoldet som standard. Efter "OK" MUST siden føre videre til rundens næste trin.
- **FR-043**: Hver arbejdsside MUST have én tydelig primær handling og en kompakt sidetitel. Handlinger, der ikke kan bruges endnu, vises med en kort forklaring på, hvad der mangler.

- **FR-044**: Ændringer MUST følge to mønstre efter hyppighed.
  - **Rettelser af shows** laves altid i et sidepanel uden at forlade listen, og kun i ugerunden: under gennemgang og i tjek-up. Backend MUST afvise en rettelse af et show, der hverken venter på koordinatoren eller er i et åbent tjek-up (409). Man skal kunne gå til forrige og næste show med tastaturet, og efter en godkendelse føres man til næste artist ("Godkend og næste").
  - **Sjældne og tunge ændringer** (artistens agent, freelancerens oplysninger) laves på en egen redigeringsside med URL, brødkrumme, "Gem" og "Annullér". Setups og personer bliver på artistsiden.
  - Modale popups MUST ikke bruges til redigering.
- **FR-045**: Alle interne sider MUST følge samme konventioner:
  - brødkrumme på undersider
  - sidens primære handling samme sted (øverst til højre i sidehovedet)
  - en kort kvittering efter gem eller godkendelse
  - filtre og valgt artist i URL'en, så de overlever navigation
  - bekræftelse kun ved destruktive handlinger (slet, afvis, spring over)
  - tomme og indlæsende tilstande på alle lister

- **FR-046**: Oprydningen MUST bevare The Bank Live-identiteten: den sorte sidebar med logo, mint som signaturfarve, Inter Tight-overskrifter, DM Mono-labels, de varme papirflader, de skarpe kanter og pileknapperne. Læsbarhed og UX forbedres gennem hierarki, tæthed og retning, ikke gennem et nyt visuelt sprog. Reglerne står i `ui-guidelines.md`.

**Rettelsesrunde (Session 3)**

- **FR-047**: Alle runder MUST kunne ses bagud. "Historik" viser alle runder, nyeste først, med uge, åbning, udfald og lukning. En lukket runde åbnes skrivebeskyttet med trin, hvem der godkendte hvert trin og hvornår, hvem der lukkede den, og rundens artister.
- **FR-048**: Hvert show MUST have sin egen kopi af setuppets freelancere. En import giver nye shows setuppets freelancere. En senere artist- eller freelancerimport MUST ikke ændre eksisterende shows. Showet viser, om dets freelancere afviger fra setuppet (hvem der kommer til og går fra), og kan opdateres til setuppets med én knap. Artistsiden viser, hvor mange kommende shows der afviger, og kan opdatere dem alle med en bekræftelse. Skifter et show setup, får det det nye setups freelancere. "Send til agenter" MUST låse freelancerne på de sendte shows, og låsen vises med hvem og hvornår. De kan stadig opdateres bagefter.
- **FR-049**: Koordinatoren MUST kunne sende en tjekket artist videre i runden uden at vente på de andre agenter. Afsendelsen gemmes med hvem og hvornår. En artist, der ikke er tjekket, kan ikke sendes videre.
- **FR-050**: Agenten MUST kunne se sine godkendte tjek-ups ("Godkendt af mig" under Opgaver og på tjek-up-siden) og rette shows i dem, indtil koordinatoren har sendt artisten videre. En rettelse efter godkendelsen er en agentrettelse og MUST mailes til koordinatoren med det samme. Efter afsendelsen MUST serveren afvise rettelser fra tjek-up'en.
- **FR-051**: Gennemgang og tjek-up MUST vise ændringerne, ikke hele tourplanen: dato, venue og by, type og hvad der er ændret ("felt: gammel → ny"). Alle felter står i rettelsespanelet, som er grupperet som showsiden og viser, hvad der er ændret og rettet. Listen MUST kunne rulles og må ikke dækkes af panelet. Feltet "Artist og setup" MUST vælges i en liste over eksisterende setups, ikke skrives som tekst.
- **FR-052**: Agentens tjek-up MUST vise fremdriften over agentens tjek-ups i de åbne runder ("2 af 5 godkendt") med tekst og form, så den kan læses uden farvesyn. "Godkend og næste" bevares.
- **FR-053**: Hovedmenuen MUST være grupperet i Arbejde (Overblik, Opgaver, Ugens runde), Data (Shows, Artister, Freelancere) og Administration (kun administratorer). Opgaver viser antallet af brugerens åbne opgaver og markerer med alert-farven, når en af dem er overskredet.
- **FR-054**: Interne MUST kunne tilføje en aktiv freelancer (med relation) til et enkelt show og fjerne en freelancer fra det. Showet markeres så som manuelt ændret med hvem og hvornår. Artistens masseopdatering MUST springe manuelt ændrede shows over. Artistsiden viser, hvor mange kommende shows der er manuelt ændret, med et link til showlisten filtreret på dem. Showets egen opdatering til setuppet er tilladt, men kræver en bekræftelse og fjerner markeringen. Det gør et skift af setup også.
- **FR-055**: Når trin 1 i ugens runde er godkendt, MUST runden være låst for nye udtræk. Importsiden MUST tilbyde "Start ugens runde forfra", som nulstiller trin 1–3 og de godkendelser, der ikke er sendt til agenter. Det, der er sendt, kører videre i sin egen runde. Uden valget MUST serveren afvise importen (409). At starte forfra logges med hvem og hvornår.
- **FR-056**: Den ansvarlige koordinator og administratorer MUST kunne melde et manglende show for en artist (startdato, og valgfrit venue, by og note) under "Ret i SystemOne" og lukke en melding uden import. Back Office MUST aldrig oprette showet selv. Mens en melding er åben, MUST en import kunne opdatere en låst runde uden at starte forfra; godkendelserne beholdes, og nye ændringer sender runden tilbage til trin 2. En import, der opretter et show for artisten på datoen, MUST lukke meldingen. Melding og lukning logges med hvem og hvornår.
- **FR-057**: Importens forhåndsvisning MUST kunne tage hvert nyt eller ændret show ud af runden ("Med i ugens runde"), også et løst muligt match. Showet importeres som altid, men dets ændringer gennemgås ikke og sendes ikke til agenten, og showlisten og showsiden viser "Sendes ikke ud". Interne MUST kunne tage showet med igen på showsiden; har det ændringer, og er trin 2 godkendt, går runden tilbage til trin 2. Begge dele logges med hvem og hvornår.

**Adgang og sikkerhed**

- **FR-034**: Kun interne MUST kunne se shows, honorar, breakeven, opgaver og rettelser. Alle interne (administratorer og medarbejdere) MUST kunne se honorar. Freelancere MUST ikke kunne se noget af det i denne feature, og deres eget overblik forbliver tomt, indtil udsendelse kommer.
- **FR-035**: Back Office MUST aldrig skrive til SystemOne og MUST aldrig sende noget til artister, band eller crew i denne feature. Kun interne mails sendes (tjek-up til agenter og rettelser til koordinatoren).
- **FR-036**: Honorar og breakeven MUST lagres som heltal eller eksakte decimaltal, aldrig som kommatal med afrunding.
- **FR-037**: En godkendt import, godkendelser, rettelser, "Send til agenter" og ændring af den ansvarlige koordinator eller en artists agent MUST registreres som hændelser med hvem og hvornår. Filens indhold gemmes ikke.

### Rettigheder

| Handling | Administrator | Medarbejder | Freelancer |
|----------|---------------|-------------|------------|
| Importere shows | Ja | Ja | Nej |
| Se shows, showdetaljer, honorar og en freelancers shows | Ja | Ja | Nej |
| Godkende ændringer og lave rettelser | Ja | Ja | Nej |
| Markere rettelser som rettet i SystemOne og afvise rettelser | Ja | Kun den ansvarlige koordinator | Nej |
| Sende til agenter | Ja | Ja | Nej |
| Se og løse opgaver (egne og kollegers) | Ja | Ja | Nej |
| Vælge agent for en artist | Ja | Ja | Nej |
| Vælge ansvarlig koordinator (indstillinger) | Ja | Nej | Nej |
| Starte ugens runde forfra ved import | Ja | Ja | Nej |
| Melde og lukke et manglende show | Ja | Kun den ansvarlige koordinator | Nej |
| Tage et show ud af runden og med igen | Ja | Ja | Nej |

### Key Entities *(include if feature involves data)*

- **Show**: En optræden eller øvning for ét setup. Har venue, by, startdato, slutdato, tidspunkt, setlængde, setup-tekst, noter, scene, status, honorar, breakeven, valuta og synlighed, som de står i SystemOne. Har ingen id fra SystemOne. Har en status: afventer godkendelse, Godkendt (klar til næste led) eller Aflyst. Kan være markeret "Mangler i SystemOne".
- **Import**: Én godkendt upload: hvem, hvornår, og hvor mange nye, ændrede og manglende shows den gav.
- **Ændring**: En afventende eller godkendt forskel på et show: type (Ny, Ændret, Mangler i SystemOne, Tilbage i SystemOne), felt, gammel og ny værdi, status (afventer koordinator, afventer agent, godkendt) og hvem der godkendte hvornår.
- **Rettelse**: Et forslag til et felt på et show, som skal rettes i SystemOne: værdi i SystemOne, rettet værdi, hvem der rettede (koordinator eller agent), status (åben, udført i SystemOne, lukket af import, afvist med begrundelse) og tidspunkter.
- **Runde** ("Ugens runde"): Én kørsel af processen. Har uge, åbningstidspunkt, hvem der åbnede (systemet eller en medarbejder), godkendelse (hvem og hvornår) for hvert af de seks trin og et udfald (afsluttet, ajourført, sprunget over). Højst én er åben. Ændringer, der sendes til agenter, og rettelser hører til den runde, de blev sendt eller lavet i.
- **Opgave**: Noget en medarbejder skal gøre: type (ugens runde, tjek-up, ret i SystemOne uden for en runde), ansvarlig (en medarbejder, eller administratorerne når ingen koordinator er valgt), frist og for tjek-up den artist, den gælder. Kun runden har gemt tilstand. De andre findes, så længe der er noget at gøre.
- **Artist** (udvidet): Har nu højst én ansvarlig agent (medarbejder).
- **Indstilling**: Den ansvarlige koordinator. Findes præcis ét sted.
- **Manglende show**: En melding om et show, der skal oprettes i SystemOne: artist, startdato, venue, by, note, hvem der meldte hvornår, og hvordan den blev lukket (af en import eller i hånden), af hvem og hvornår. Ikke et show.
- **Show** (udvidet): Kan være taget ud af runden, med hvem og hvornår.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Testdatafilen (185 rækker) giver en forhåndsvisning på under 5 sekunder, og samme fil uploadet igen efter "OK" giver 0 ændringer.
- **SC-002**: I en testfil, hvor 10 kommende shows har fået ny dato, nyt tidspunkt, ny venue eller nyt setup (ét parameter hver), og 5 er tilføjet, opstår 0 dubletter: præcis 10 ændrede og 5 nye.
- **SC-003**: En koordinator kan gennemgå og godkende en uges ændringer for 40 artister og sende til agenter på under 30 minutter, mod ca. 10 timer om ugen i dag (ClickUp, Kvalitetsattributter).
- **SC-004**: 100 % af rettelser lavet i Back Office havner i den ansvarlige koordinators "Ret i SystemOne"-opgave, og 0 rettelser kræver en ny upload for at blive lukket.
- **SC-005**: 100 % af åbne opgaver har en synlig ansvarlig og en frist. En åben tjek-up eller en artist, der ikke er klar, forhindrer hverken import, godkendelse eller afsendelse for andre artister.
- **SC-006**: Showlisten med 1000 kommende shows, 40 artister og 500 freelancere vises og filtreres uden mærkbar ventetid (under 1 sekund) (ClickUp T15).
- **SC-008**: Gennemgangen viser aldrig mere end én artists shows ad gangen og har højst én godkendelseshandling per artist. Med testdata (184 shows) har siden højst 50 knapper, mod 370 før oprydningen.
- **SC-009**: Showlisten viser mindst 15 shows i et skærmbillede på 1440×900 (før: 8).
- **SC-010**: En administrator kan på Overblik se, hvilket trin runden er på, og hvem der godkendte de foregående trin, uden at åbne andre sider.
- **SC-007**: 100 % af forsøgene på at se shows, honorar eller opgaver som freelancer, eller ændre indstillinger som almindelig medarbejder, afvises af serveren, også når brugerfladen omgås.

## Assumptions

- **Udtrækket er altid fuldt og indeholder kun kommende shows.** Det indeholder alle artister. Derfor markeres kun shows fra i dag og frem som "Mangler i SystemOne", når de ikke står i filen, og forhåndsvisningen advarer, hvis det ligner et delvist udtræk.
- **Showdata opdateres ved "OK", og godkendelse er et kvalitetstjek.** SystemOne er sandheden, så Back Office viser altid seneste import. Godkendelse bekræfter, at ændringerne er set og korrekte. Fejl rettes i SystemOne via rettelser, ikke ved at afvise importen.
- **Rettelser udføres i SystemOne, og BPMN TO-BE afgør rækkefølgen.** Alle rettelser opdaterer Back Office med det samme og går parallelt til koordinatoren, der retter SystemOne, og produktionen. En import overskriver ikke en åben rettelse med den gamle værdi. En senere import med en anden værdi fanges som en almindelig ændring (constitution I, v3.0.0).
- **"Artist"-kolonnen er nøglen til setup.** Den har formen "Ella August - Band" og svarer til setuppets SystemOne-navn fra feature 001. "Setup"-kolonnen er fri tekst fra SystemOne (fx "Solo - Laurits er med") og gemmes på showet som setup-tekst.
- **Freelancere kopieres fra setuppet til showet.** Showet beholder sin kopi, indtil den opdateres (FR-048). Bemanding per show (hvem der kan, hvem der er afløser) hører til availability i en senere feature.
- **Én ansvarlig koordinator.** Ugens runde og "Ret i SystemOne"-opgaven går til den person, der er valgt i indstillinger. Andre interne kan stadig løse opgaverne.
- **Agent er en jobfunktion, ikke en systemrolle.** Agent er en medarbejder valgt per artist. Systemrollerne Administrator og Medarbejder er uændrede.
- **Mail til agenter er intern.** Den går gennem det eksisterende mailmodul og fanges lokalt i udviklingsmiljøet.
- **Synlighed og Status gemmes som i SystemOne.** Status er fx "Bekræftet" eller "Produktion". Synlighed styrer i SystemOne, om holdet kan se showet. Koder som "IE-" er ikke forklaret af kunden, så Back Office fortolker dem ikke i denne feature og ændrer aldrig synlighed.
- **Ugentlig mandagsrunde er TO-BE.** I dag kører runderne cirka en gang om måneden og tager op til 3 uger, fordi godkendelser ligger 5–10 dage og nye shows kommer til undervejs (transskription 26/11). BPMN TO-BE indfører et fast mandags-tjek, så runderne bliver små. Overspringning (FR-033) dækker uger med for travlt.
- **Agent er bookeren.** Kunden bruger "agent" om den booker, der har dialogen med arrangøren og kan bekræfte detaljer, som ikke står i SystemOne.
- **Uden for scope**: udsendelse af tourplaner til band og crew (BPMN "Send showdata" og alt efter), PDF og weblink (F16, F17), freelancernes svar på datoer, automatisk datarensning af venue-forkortelser m.m. (F19) og statistik (F25). Showenes status "Godkendt" er forberedt til udsendelsesfeaturen.
- **Skala.** Ca. 1000 kommende shows, 40 artister, 500 freelancere og 11 interne (ClickUp T15).
- **Sprog.** Brugerfladen er på dansk.
