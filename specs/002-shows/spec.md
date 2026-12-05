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

Medarbejderen åbner et show og ser alle showets oplysninger, inklusive honorar, artistens setup, setup-teksten fra SystemOne (fx "Solo - Laurits er med"), artistens ansvarlige agent og de freelancere, der er knyttet til setuppet, med deres relation (fx "Trommeslager"). Afventende ændringer og rettelser vises med gammel og ny værdi.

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

### User Story 3 - Koordinator godkender ændringer i opgavefanen (Priority: P3)

**Som** koordinator **vil jeg** godkende ugens ændringer i ét overblik på skærmen, enkeltvis eller samlet, **så** jeg undgår at printe tourplaner til godkendelse og minimerer spildt arbejde. (ClickUp #11, #12, F8)

Efter "OK" ligger der en opgave i koordinatorens "Opgaver". Opgaven åbner et overblik over alle afventende ændringer grupperet per artist og vist som en tourplan: DAG, DATO, TID, VENUE, BY, SETUP, NOTER, STATUS og HONORAR, med "Ny" på nye shows og de ændrede felter fremhævet med den gamle værdi.

Koordinatoren kan godkende hvert show for sig, alle for én artist eller alle på én gang.

Finder koordinatoren en fejl, retter koordinatoren feltet direkte i overblikket. Det gemmes som en rettelse (US4). Showdata ændres først, når rettelsen er udført i SystemOne, fordi SystemOne er sandheden.

**Why this priority**: Godkendelsen er koordinatorens kvalitetstjek og erstatter print og manuel gennemlæsning.

**Independent Test**: Importér testdata, og bekræft, at der ligger én opgave med 184 nye shows. Godkend ét show, så alle for "Saveus", så resten. Bekræft, at opgaven er løst, og at intet show længere står som afventende koordinator.

**Acceptance Scenarios**:

1. **Given** afventende ændringer, **When** koordinatoren åbner opgaven, **Then** vises de per artist i tourplanformatet med nye og ændrede felter markeret.
2. **Given** overblikket, **When** koordinatoren godkender ét show, én artist eller alle, **Then** godkendes præcis de ændringer, og det registreres hvem og hvornår.
3. **Given** et ændret show, der ændres igen af en ny import, før det er godkendt, **When** overblikket vises, **Then** står showet én gang med den oprindelige godkendte værdi som gammel og den nyeste værdi som ny.
4. **Given** et ændret show, der ændres tilbage til den godkendte værdi af en ny import, **When** overblikket vises, **Then** er ændringen væk.

---

### User Story 4 - Rettelser bliver til en opgave om at rette SystemOne (Priority: P4)

**Som** koordinator **vil jeg** have alle rettelser samlet i én opgave og rette data ét sted (SystemOne), **så** jeg ikke retter det samme to gange, og fejlen ikke kommer igen ved næste udtræk. (ClickUp #10, F3, F4)

Når koordinatoren eller agenten retter et felt på et show, gemmes rettelsen med showet, feltet, værdien fra SystemOne, den rettede værdi og hvem der rettede. Den ansvarlige koordinator får en opgave "Ret i SystemOne" med alle åbne rettelser. Koordinatorens egne rettelser vises ved siden af værdien fra SystemOne, indtil de er udført (BPMN "Ret SystemOne og Back Office"). Agentens rettelser opdaterer showet i Back Office med det samme (BPMN "Lav rettelser i Back office"), se US5.

Koordinatoren retter i SystemOne, markerer rettelsen (eller alle) som rettet og trykker "OK". Så opdateres showet i Back Office til den rettede værdi, hvis det ikke allerede er sket, og rettelsen lukkes. Der skal ikke uploades et nyt udtræk. Giver en senere import en anden værdi, vises det som en almindelig ændring. Så bliver en rettelse, der ikke kom ind i SystemOne, fanget.

**Why this priority**: Rettelser skal laves i SystemOne, ellers kommer fejlen igen ved næste udtræk (constitution I, ClickUp F3 og F4). At kræve en ny upload for at lukke en rettelse ville være spildt arbejde (ClickUp #12).

**Independent Test**: Ret tidspunktet på ét show, og bekræft, at den ansvarlige koordinator har en "Ret i SystemOne"-opgave med rettelsen. Markér den som rettet, og tryk "OK": showet viser det rettede tidspunkt, og opgaven er løst uden ny upload. Upload et udtræk med det rettede tidspunkt: 0 ændringer. Upload et med det gamle: én ændring, der afventer koordinatoren.

**Acceptance Scenarios**:

1. **Given** et show i koordinatorens overblik, **When** koordinatoren retter et felt, **Then** gemmes en rettelse, showets data er uændret, og den ansvarlige koordinator har en åben "Ret i SystemOne"-opgave med rettelsen. En agentrettelse i tjek-up opdaterer derimod showet straks (FR-018, US5).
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
2. **Given** alle ændringer er godkendt og alle koordinatorens rettelser markeret som rettet, **When** koordinatoren trykker "Send til agenter", **Then** får hver artists agent én opgave og én mail per artist med godkendte ændringer.
3. **Given** en artist uden agent, **When** der sendes til agenter, **Then** går artistens tjek-up til den ansvarlige koordinator, og det vises tydeligt, at artisten mangler en agent.
4. **Given** en agentopgave, **When** agenten godkender et show eller alle, **Then** registreres det med hvem og hvornår.
5. **Given** agenten har rettet et felt i sin tjek-up, **When** rettelsen gemmes, **Then** viser showet den rettede værdi med det samme, og rettelsen står i den ansvarlige koordinators "Ret i SystemOne"-opgave.
6. **Given** en anden medarbejder end agenten, **When** medarbejderen åbner og godkender agentens opgave (fx fordi agenten er syg), **Then** er det tilladt, og det registreres, hvem der godkendte.
7. **Given** en ændring, der afventer agenten, **When** en ny import ændrer feltet igen, **Then** går ændringen tilbage til koordinatoren og forsvinder fra agentens tjek-up.
8. **Given** et show markeret "Mangler i SystemOne", **When** agenten godkender det, **Then** får showet status "Aflyst" og bliver aldrig "Godkendt".
9. **Given** agenten har godkendt alle shows, men koordinatoren har endnu ikke rettet agentens rettelser i SystemOne, **When** showene vises, **Then** er de "Godkendt" og klar til næste led.
10. **Given** en åben rettelse fra agenten, **When** en import stadig indeholder den gamle værdi fra SystemOne, **Then** forbliver showets rettede værdi, og der oprettes ingen ændring for feltet.

---

### User Story 6 - Mandagsopgave til den ansvarlige koordinator (Priority: P6)

**Som** koordinator **vil jeg** have én samlet proces fra start til slut, der ikke venter på mine kolleger, **så** jeg kan lukke den på egne præmisser og ved en frist. (ClickUp #1, #2, #15, F7, F14)

En administrator vælger under "Indstillinger", hvilken medarbejder der er ansvarlig koordinator. Hver mandag morgen får den medarbejder en opgave: "Upload nyt udtræk fra SystemOne, godkend ændringer, ret i SystemOne og send til agenter". Opgaven viser, hvor langt den er (upload, godkend, ret, send) og har en frist.

Har koordinatoren ikke tid, kan opgaven springes over. Ændringerne venter så og lægges sammen med næste uges runde.

**Why this priority**: Mandagsrutinen starter hele processen (BPMN "Mandags check-up"), men alt kan også startes manuelt med en upload, så den kommer sidst.

**Independent Test**: Vælg en koordinator i indstillinger. Simulér en mandag, og bekræft, at præcis én opgave er oprettet til den medarbejder. Spring den over, simulér næste mandag, og bekræft, at der kun er én åben mandagsopgave.

**Acceptance Scenarios**:

1. **Given** en valgt ansvarlig koordinator, **When** det bliver mandag, **Then** oprettes én mandagsopgave til personen med frist.
2. **Given** en åben mandagsopgave fra sidste uge, **When** det bliver mandag igen, **Then** oprettes der ikke en ekstra. Den åbne opgave fortsætter og vises som overskredet.
3. **Given** en mandagsopgave, **When** koordinatoren springer den over, **Then** lukkes den som sprunget over, og afventende ændringer bliver i næste runde.
4. **Given** en import uden ændringer og ingen afventende ændringer eller åbne rettelser, **When** koordinatoren trykker "OK", **Then** lukkes mandagsopgaven som "Ajourført".
5. **Given** en almindelig medarbejder, **When** medarbejderen forsøger at ændre den ansvarlige koordinator, **Then** afvises det.
6. **Given** en opgave, hvis frist er overskredet, **When** opgaven vises, **Then** er den markeret som overskredet.

---

### Edge Cases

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
- Agenten deaktiveres. Artisten har så ingen agent, og nye tjek-ups går til den ansvarlige koordinator. Åbne opgaver kan godkendes af enhver medarbejder.
- Der er ikke valgt nogen ansvarlig koordinator. Der oprettes ingen mandagsopgave, "Send til agenter" afvises, og administratorer ser en advarsel på "Opgaver".
- Ny import, mens agenterne har opgaver. Nye ændringer afventer koordinatoren og indgår i næste afsendelse. Ændres et felt, som agenten ikke har godkendt endnu, går det tilbage til koordinatoren (FR-014), så agenten aldrig godkender en forældet værdi.
- En rettelse er forkert, eller agenten og koordinatoren er uenige. Den afvises med en begrundelse (FR-019) og hænger ikke.
- Koordinatoren er uenig i en agentrettelse, som allerede står på showet. Den afvises med en begrundelse, og showet får værdien fra SystemOne igen (FR-019).
- En import indeholder allerede den rettede værdi, før koordinatoren har bekræftet rettelsen (nogen har rettet i SystemOne). Rettelsen lukkes automatisk.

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
- **FR-015**: Koordinatoren MUST kunne godkende ændringer for ét show, for én artist eller alle på én gang. Agenten MUST kunne godkende ét show eller alle i sin opgave.
- **FR-016**: Hver godkendelse MUST registreres med hvem og hvornår.
- **FR-017**: Overblikket i opgaverne MUST vise shows grupperet per artist i tourplanformatet: DAG (ugedag eller "Flere dage"), DATO (dato eller interval), TID, VENUE, BY, SETUP (setlængde og setup-tekst), NOTER (noter og scene), STATUS og HONORAR (en streg i stedet for 0, jf. ClickUp F19), med "Ny" og fremhævede ændrede felter med gammel værdi.

**Rettelser til SystemOne**

- **FR-018**: Koordinatoren og agenten MUST kunne rette ethvert felt på et show. Det gemmes som en rettelse med show, felt, seneste værdi fra SystemOne, rettet værdi, hvem og hvornår. En rettelse lavet i en tjek-up er en agentrettelse. Serveren MUST afvise den, hvis showet ikke er i en åben tjek-up, og showet MUST opdateres med det samme (BPMN "Lav rettelser i Back office"). Alle andre rettelser er koordinatorrettelser, og showet MUST ikke ændres, før de er udført i SystemOne (FR-021). Constitution I (v2.3.0).
- **FR-019**: Der MUST højst være én åben rettelse per show og felt. En ny rettelse af samme felt erstatter den gamle. Interne MUST kunne afvise en rettelse med en begrundelse, fx hvis den er forkert eller agenten og koordinatoren er uenige. En afvist rettelse lukkes, og en afvist agentrettelse sætter showet tilbage til værdien fra SystemOne.
- **FR-020**: Alle åbne rettelser fra koordinator og agenter MUST samles i én opgave "Ret i SystemOne" hos den ansvarlige koordinator. Der er højst én åben opgave af den type, og nye rettelser tilføjes den. Koordinatoren MUST kunne markere én eller alle som "Rettet i SystemOne" og bekræfte med "OK".
- **FR-021**: Når koordinatoren bekræfter "Rettet i SystemOne", MUST showet i Back Office have den rettede værdi, og rettelsen lukkes uden ny import. Opdateringen giver ikke en ny ændring til godkendelse. Mens en agentrettelse er åben, MUST en import med den seneste værdi fra SystemOne ikke ændre feltet. Indeholder en import den rettede værdi, MUST rettelsen lukkes. Indeholder en import en tredje værdi, MUST det behandles som en almindelig ændring (FR-011). Rettelsen forbliver åben som en koordinatorrettelse, der ikke er anvendt, så agenten ser feltet igen i næste tjek-up.
- **FR-022**: Åbne rettelser MUST vises ved siden af værdien fra SystemOne på showet. For koordinatorens rettelser gælder værdien fra SystemOne, indtil rettelsen er udført. For agentens rettelser gælder den rettede værdi.

**Agenter og tjek-up**

- **FR-023**: Hver artist MUST kunne have højst én ansvarlig agent, som er en aktiv medarbejder. Interne MUST kunne vælge og skifte agent på artistsiden.
- **FR-024**: En artist MUST være klar til agenten, når ingen af artistens ændringer afventer koordinatoren, og ingen af koordinatorens rettelser (dem, der ikke er anvendt på showet) er åbne. Åbne agentrettelser blokerer ikke (BPMN parallelt). "Send til agenter" MUST sende for alle klare artister. Artister, der ikke er klar, venter uden at blokere de andre (ClickUp F14). "Send til agenter" MUST afvises, når der ikke er valgt en ansvarlig koordinator.
- **FR-025**: "Send til agenter" MUST give hver klar artist én åben tjek-up-opgave hos artistens agent og sende agenten én mail med link. Har artisten allerede en åben tjek-up, tilføjes de nye ændringer til den. Fristen regnes fra den ældste afsendelse, der endnu ikke er agentgodkendt, så nye ændringer forlænger den ikke. Artister uden agent MUST få opgaven tildelt den ansvarlige koordinator med en tydelig markering.
- **FR-026**: En tjek-up MUST være afsluttet, når alle dens ændringer er godkendt af agenten. Agentens rettelser tilføjes "Ret i SystemOne"-opgaven (FR-020).
- **FR-027**: Et show MUST være "Godkendt" (klar til næste led), når alle dets ændringer er godkendt af agenten. Åbne rettelser fra agenten blokerer ikke, fordi koordinatoren retter SystemOne parallelt (BPMN). En godkendt "Mangler i SystemOne" MUST give status "Aflyst", aldrig "Godkendt".

**Opgaver, frister og indstillinger**

- **FR-028**: Interne MUST have en fane "Opgaver" med deres egne åbne opgaver og, for alle interne, alle åbne opgaver, så en kollega kan overtage (ClickUp F12, F14).
- **FR-029**: Hver opgave MUST have en ansvarlig og en frist (constitution I). Frister: mandagsopgaven tirsdag kl. 16, "Godkend ændringer" (når der ikke er en åben mandagsopgave) 1 arbejdsdag efter importen, tjek-up 2 arbejdsdage efter afsendelse, "Ret i SystemOne" 1 arbejdsdag efter den ældste åbne rettelse. Er der ikke valgt en ansvarlig koordinator, er administratorerne ansvarlige for de opgaver, der ellers ville gå til koordinatoren. Overskredne opgaver MUST markeres med alert-farven.
- **FR-030**: Administratorer MUST kunne vælge den ansvarlige koordinator under "Indstillinger". Det MUST være en aktiv medarbejder.
- **FR-031**: Hver mandag kl. 07 (dansk tid) MUST systemet oprette en mandagsopgave til den ansvarlige koordinator, medmindre der allerede er en åben. Så fortsætter den åbne opgave med sin oprindelige frist og vises som overskredet.
- **FR-032**: Mandagsopgaven MUST vise sine trin: upload, godkend ændringer, ret i SystemOne, send til agenter. Den MUST vise overskredne tjek-ups. Mandagsopgaven MUST også oprettes, før den lukkes af en import eller en afsendelse samme uge, så den aldrig bliver hængende. Den MUST lukkes, når alle klare artister er sendt til agenterne, eller som "Ajourført", når en import giver 0 ændringer, og der ikke er afventende ændringer eller åbne rettelser.
- **FR-033**: Koordinatoren MUST kunne springe en mandagsopgave over. Afventende ændringer MUST så blive og indgå i næste runde (ClickUp F7).

**Adgang og sikkerhed**

- **FR-034**: Kun interne MUST kunne se shows, honorar, breakeven, opgaver og rettelser. Alle interne (administratorer og medarbejdere) MUST kunne se honorar. Freelancere MUST ikke kunne se noget af det i denne feature, og deres eget overblik forbliver tomt, indtil udsendelse kommer.
- **FR-035**: Back Office MUST aldrig skrive til SystemOne og MUST aldrig sende noget til artister, band eller crew i denne feature. Kun interne mails til agenter sendes.
- **FR-036**: Honorar og breakeven MUST lagres som heltal eller eksakte decimaltal, aldrig som kommatal med afrunding.
- **FR-037**: En godkendt import, godkendelser, rettelser, "Send til agenter" og ændring af den ansvarlige koordinator eller en artists agent MUST registreres som hændelser med hvem og hvornår. Filens indhold gemmes ikke.

### Rettigheder

| Handling | Administrator | Medarbejder | Freelancer |
|----------|---------------|-------------|------------|
| Importere shows | Ja | Ja | Nej |
| Se shows, showdetaljer, honorar og en freelancers shows | Ja | Ja | Nej |
| Godkende ændringer og lave rettelser | Ja | Ja | Nej |
| Markere rettelser som rettet i SystemOne, sende til agenter | Ja | Ja | Nej |
| Se og løse opgaver (egne og kollegers) | Ja | Ja | Nej |
| Vælge agent for en artist | Ja | Ja | Nej |
| Vælge ansvarlig koordinator (indstillinger) | Ja | Nej | Nej |

### Key Entities *(include if feature involves data)*

- **Show**: En optræden eller øvning for ét setup. Har venue, by, startdato, slutdato, tidspunkt, setlængde, setup-tekst, noter, scene, status, honorar, breakeven, valuta og synlighed, som de står i SystemOne. Har ingen id fra SystemOne. Har en status: afventer godkendelse, Godkendt (klar til næste led) eller Aflyst. Kan være markeret "Mangler i SystemOne".
- **Import**: Én godkendt upload: hvem, hvornår, og hvor mange nye, ændrede og manglende shows den gav.
- **Ændring**: En afventende eller godkendt forskel på et show: type (Ny, Ændret, Mangler i SystemOne, Tilbage i SystemOne), felt, gammel og ny værdi, status (afventer koordinator, afventer agent, godkendt) og hvem der godkendte hvornår.
- **Rettelse**: Et forslag til et felt på et show, som skal rettes i SystemOne: værdi i SystemOne, rettet værdi, hvem der rettede (koordinator eller agent), status (åben, udført i SystemOne, lukket af import, afvist med begrundelse) og tidspunkter.
- **Opgave**: Noget en medarbejder skal gøre: type (mandagsopgave, godkend ændringer, ret i SystemOne, tjek-up), ansvarlig (en medarbejder, eller administratorerne når ingen koordinator er valgt), frist og for tjek-up den artist, den gælder. Kun mandagsopgaven har en gemt afslutning (sendt, sprunget over, ajourført). De andre findes, så længe der er noget at gøre.
- **Artist** (udvidet): Har nu højst én ansvarlig agent (medarbejder).
- **Indstilling**: Den ansvarlige koordinator. Findes præcis ét sted.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Testdatafilen (185 rækker) giver en forhåndsvisning på under 5 sekunder, og samme fil uploadet igen efter "OK" giver 0 ændringer.
- **SC-002**: I en testfil, hvor 10 kommende shows har fået ny dato, nyt tidspunkt, ny venue eller nyt setup (ét parameter hver), og 5 er tilføjet, opstår 0 dubletter: præcis 10 ændrede og 5 nye.
- **SC-003**: En koordinator kan gennemgå og godkende en uges ændringer for 40 artister og sende til agenter på under 30 minutter, mod ca. 10 timer om ugen i dag (ClickUp, Kvalitetsattributter).
- **SC-004**: 100 % af rettelser lavet i Back Office havner i den ansvarlige koordinators "Ret i SystemOne"-opgave, og 0 rettelser kræver en ny upload for at blive lukket.
- **SC-005**: 100 % af åbne opgaver har en synlig ansvarlig og en frist. En åben tjek-up eller en artist, der ikke er klar, forhindrer hverken import, godkendelse eller afsendelse for andre artister.
- **SC-006**: Showlisten med 1000 kommende shows, 40 artister og 500 freelancere vises og filtreres uden mærkbar ventetid (under 1 sekund) (ClickUp T15).
- **SC-007**: 100 % af forsøgene på at se shows, honorar eller opgaver som freelancer, eller ændre indstillinger som almindelig medarbejder, afvises af serveren, også når brugerfladen omgås.

## Assumptions

- **Udtrækket er altid fuldt og indeholder kun kommende shows.** Det indeholder alle artister. Derfor markeres kun shows fra i dag og frem som "Mangler i SystemOne", når de ikke står i filen, og forhåndsvisningen advarer, hvis det ligner et delvist udtræk.
- **Showdata opdateres ved "OK", og godkendelse er et kvalitetstjek.** SystemOne er sandheden, så Back Office viser altid seneste import. Godkendelse bekræfter, at ændringerne er set og korrekte. Fejl rettes i SystemOne via rettelser, ikke ved at afvise importen.
- **Rettelser udføres i SystemOne, og BPMN TO-BE afgør rækkefølgen.** Koordinatorens rettelser er forslag, indtil koordinatoren bekræfter, at de er udført i SystemOne ("Ret SystemOne og Back Office"). Agentens rettelser opdaterer Back Office med det samme og går parallelt til koordinatoren og produktionen ("Lav rettelser i Back office"). En import overskriver ikke en åben agentrettelse med den gamle værdi. En senere import med en anden værdi fanges som en almindelig ændring (constitution I, v2.3.0).
- **"Artist"-kolonnen er nøglen til setup.** Den har formen "Ella August - Band" og svarer til setuppets SystemOne-navn fra feature 001. "Setup"-kolonnen er fri tekst fra SystemOne (fx "Solo - Laurits er med") og gemmes på showet som setup-tekst.
- **Freelancere er knyttet til shows via setuppet.** Alle freelancere i setuppet vises på showet. Bemanding per show (hvem der kan, hvem der er afløser) hører til availability i en senere feature.
- **Én ansvarlig koordinator.** Mandagsopgaven og "Ret i SystemOne"-opgaven går til den person, der er valgt i indstillinger. Andre interne kan stadig løse opgaverne.
- **Agent er en jobfunktion, ikke en systemrolle.** Agent er en medarbejder valgt per artist. Systemrollerne Administrator og Medarbejder er uændrede.
- **Mail til agenter er intern.** Den går gennem det eksisterende mailmodul og fanges lokalt i udviklingsmiljøet.
- **Synlighed og Status gemmes som i SystemOne.** Status er fx "Bekræftet" eller "Produktion". Synlighed styrer i SystemOne, om holdet kan se showet. Koder som "IE-" er ikke forklaret af kunden, så Back Office fortolker dem ikke i denne feature og ændrer aldrig synlighed.
- **Ugentlig mandagsrunde er TO-BE.** I dag kører runderne cirka en gang om måneden og tager op til 3 uger, fordi godkendelser ligger 5–10 dage og nye shows kommer til undervejs (transskription 26/11). BPMN TO-BE indfører et fast mandags-tjek, så runderne bliver små. Overspringning (FR-033) dækker uger med for travlt.
- **Agent er bookeren.** Kunden bruger "agent" om den booker, der har dialogen med arrangøren og kan bekræfte detaljer, som ikke står i SystemOne.
- **Uden for scope**: udsendelse af tourplaner til band og crew (BPMN "Send showdata" og alt efter), PDF og weblink (F16, F17), freelancernes svar på datoer, automatisk datarensning af venue-forkortelser m.m. (F19) og statistik (F25). Showenes status "Godkendt" er forberedt til udsendelsesfeaturen.
- **Skala.** Ca. 1000 kommende shows, 40 artister, 500 freelancere og 11 interne (ClickUp T15).
- **Sprog.** Brugerfladen er på dansk.
