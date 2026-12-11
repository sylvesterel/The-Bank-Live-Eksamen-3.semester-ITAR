# Feature Specification: Rettelser efter afklaringsmøde

**Feature Branch**: `main` (ingen egen branch, efter aftale)

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Rettelser efter afklaringsmøde med kunden. Ønsker: 1) Kompakt dato-overblik med status og mulighed for at folde ud, evt. tur-/sommerperspektiv. 2) Filtrering på år, sæson eller tour, og checkbox til at fravælge shows (fx 2028). 3) Mulighed for at agenten kan tilføje et nyt show. 4) Søgning på freelancer på tværs af artister. 5) Tags som "bekræftet tid", "ny dato" og "ændret dag". 6) Notifikationsindstillinger (mail/telefon) og evt. SMS med link. Bekymring: shows kan hobe sig op, hvis nogen ikke handler; svaret var, at forhåndsgodkendte rettelser minimerer arbejdet i næste runde. Ønsket om at synliggøre shows i SystemOne direkte kræver en ny aftale med freelancerne om, at man først er hyret ved besked; SystemOne får segmentering i 2027. Gruppen vil brugerteste for at validere løsningen."

**Kilder**: afklaringsmøde med kunden (referat ovenfor); constitution v3.0.0 (I: SystemOne er eneste sandhed, rettelser går til koordinatoren; III: rollebaseret adgang); 002-shows (US4 rettelser, US5 agentens tjek-up, "Sendes ikke ud" ved import); 003-bemanding (bemanding per artist, freelancernes svar); 004-overblik-og-historik (svar-matrix, søgning og sider).

## Clarifications

### Session 2026-12-11

- Q: Hvem er dato-overblikket til? → A: De interne under Bemanding. Hvert show på en artists bemanding er en række, der kan foldes ud: sammenfoldet giver den et hurtigt overblik over showet med antal ja og nej, og foldet ud kan man udfylde bemandingen i detaljer som i dag.
- Q: Hvor kommer en tour fra? → A: Tour er en helt ny funktion og tages ikke med nu. Filtreringen er på år og sæson.
- Q: Skal der sendes SMS, og skal freelancere have notifikationsindstillinger? → A: Nej, ingen af delene tages med nu.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bemandingens shows som rækker, der kan foldes ud (Priority: P1)

**Som** produktionsansvarlig **vil jeg** se en artists shows under Bemanding som kompakte rækker med status og antal ja og nej, og folde et show ud, når jeg skal arbejde med det, **så** jeg kan overskue en hel sommer på én skærm i stedet for at scrolle gennem store kort.

**Independent Test**: Med en artist med 30 shows sendt til produktion, hvor ét show har 3 "Kan" og 1 "Kan ikke": åbn artistens bemanding. Bekræft én sammenfoldet række per show med dato, ugedag, by, venue, status og antal svar, og at showet med en afvisning har "1 Kan ikke". Fold det ud: freelancerne med svar og handlingerne (registrere svar, skifte, fjerne, tilføje, godkende) vises som i dag. Fold det sammen igen.

**Acceptance Scenarios**:

1. **Given** en artists bemanding, **When** siden åbnes, **Then** står hvert show som én sammenfoldet række i datoorden med dato, ugedag, tid, by, venue, bemandingsstatus (fx "Til godkendelse", "Find afløser", "Sendt") og antal per svar: Kan, Kan ikke og mangler svar.
2. **Given** en række, **When** brugeren folder den ud, **Then** vises showets detaljer og freelancere med alle handlinger fra i dag, uden at forlade siden.
3. **Given** en udfoldet række, **When** brugeren folder den sammen, **Then** er antallet på rækken opdateret med det, der blev ændret.
4. **Given** "Fold alle ud" eller "Fold alle sammen", **When** brugeren vælger det, **Then** gælder det alle viste shows.
5. **Given** et link til et bestemt show (fra svar-matrixen, showsiden eller historikken), **When** siden åbnes, **Then** er netop det show foldet ud, og siden står ved det.
6. **Given** fanerne "Kræver handling", "Sendt" og "Alle" og "Godkend alle", **When** rækkerne er sammenfoldede, **Then** virker de som i dag.

---

### User Story 2 - Filtrér på år og sæson og fravælg shows (Priority: P1)

**Som** koordinator **vil jeg** filtrere shows på år eller sæson og fravælge alle viste shows med ét flueben, **så** fx alle shows i 2028 ikke kommer med i ugens runde og ikke hober sig op hos agenter og freelancere.

**Independent Test**: Importér en tourplan med shows i 2027 og 2028. Filtrér på år 2028 i importens forhåndsvisning, og fjern fluebenet "Med i runden" for de viste. Bekræft, at 2028-showene importeres, står "Sendes ikke ud" og ikke kommer i gennemgangen, mens 2027-showene gør.

**Acceptance Scenarios**:

1. **Given** importens forhåndsvisning, showlisten, svar-matrixen eller en artists bemanding, **When** brugeren vælger et år eller en sæson, **Then** vises kun de shows, der passer, og filtret står i URL'en.
2. **Given** et filter i importens forhåndsvisning, **When** koordinatoren fjerner fluebenet for alle viste, **Then** tages netop de viste shows ud af runden ("Sendes ikke ud", 002) og ingen andre.
3. **Given** et show taget ud af runden, **When** det senere skal med, **Then** kan det tages med igen på showsiden som i dag.
4. **Given** sæsonen "Sommer", **When** der filtreres, **Then** vises shows med startdato i maj til september (begge inkl.); "Vinter" er resten af året.

---

### User Story 3 - Mærker: "Ny dato", "Ændret dag" og "Bekræftet tid" (Priority: P1)

**Som** koordinator, agent, produktionsansvarlig eller freelancer **vil jeg** se præcist, hvad der er sket med et show, med korte mærker, **så** jeg ikke skal læse gammel og ny værdi for at forstå det.

**Independent Test**: Importér en tourplan, hvor ét show er nyt, ét har flyttet dato, og ét har fået tiden "20:00" i stedet for "TBA". Bekræft mærkerne "Ny dato", "Ændret dag" og "Bekræftet tid" i gennemgangen, tjek-up'en, printet og freelancerens "Mine shows" og mail.

**Acceptance Scenarios**:

1. **Given** et nyt show, **When** det vises, **Then** har det mærket "Ny dato".
2. **Given** et show, hvis startdato er ændret, **When** det vises, **Then** har det mærket "Ændret dag", og gammel og ny dato kan ses.
3. **Given** et show, hvis tid gik fra tom eller ikke-klokkeslæt (fx "TBA") til et klokkeslæt, **When** det vises, **Then** har det mærket "Bekræftet tid".
4. **Given** et show, hvor tiden ændres fra ét klokkeslæt til et andet, **When** det vises, **Then** har det mærket "Ændret tid".
5. **Given** andre ændrede felter, **When** showet vises, **Then** har det det eksisterende mærke "Ændret".

---

### User Story 4 - Agenten tilføjer et nyt show (Priority: P2)

**Som** agent **vil jeg** kunne tilføje et show, jeg har aftalt, men som ikke er i SystemOne endnu, **så** det kommer med i tourplanen uden at vente på næste import.

Et show fra agenten er en rettelse af typen "nyt show" (constitution I: Back Office ændrer kun sin kopi gennem import eller rettelse). Showet står i Back Office med det samme, markeret "Ikke i SystemOne endnu", og den ansvarlige koordinator får det i "Ret i SystemOne" for at oprette det dér. Når en import indeholder et show, der matcher, lukkes rettelsen stille, og showet er SystemOnes.

**Independent Test**: Log ind som agent for "Ella August". Tilføj et show (dato, by, venue, setup, tid). Bekræft, at showet står i artistens tourplan markeret "Ikke i SystemOne endnu", og at koordinatorens "Ret i SystemOne" har det. Importér en tourplan med showet: rettelsen er lukket, og der er ingen dublet og ingen ny ændring at godkende.

**Acceptance Scenarios**:

1. **Given** en agent på en artist, **When** agenten tilføjer et show med mindst setup, startdato og by, **Then** oprettes showet i Back Office, markeret "Ikke i SystemOne endnu", og hændelsen logges med hvem og hvornår.
2. **Given** et tilføjet show, **When** koordinatoren åbner "Ret i SystemOne", **Then** står det som "Opret show" med alle felter.
3. **Given** et tilføjet show, **When** en import indeholder et show, der matcher det, **Then** lukkes rettelsen, og der oprettes ingen dublet og ingen ændring at godkende.
4. **Given** et tilføjet show, **When** koordinatoren afviser det, **Then** fjernes showet fra Back Office, og agenten kan se afvisningen.
5. **Given** en medarbejder, der ikke er agent for artisten, ansvarlig koordinator eller administrator, **When** de forsøger at tilføje et show, **Then** afvises det (403).

---

### User Story 5 - Find en freelancer på tværs af artister (Priority: P2)

**Som** produktionsansvarlig **vil jeg** søge på en freelancer og se alle deres shows og svar på tværs af artister, **så** jeg kan se, om de allerede er booket den dag, før jeg spørger dem til en anden artist.

**Independent Test**: Sæt freelanceren "Anna" på shows hos to artister. Søg "Anna" i svar-matrixen. Bekræft, at kun shows med Anna vises, fra begge artister, med Annas svar fremhævet.

**Acceptance Scenarios**:

1. **Given** svar-matrixen, **When** brugeren søger på en freelancers navn, **Then** vises kun shows, hvor freelanceren er på, på tværs af alle artister og uanset "Mine".
2. **Given** en søgning, **When** resultatet vises, **Then** står freelancerens svar på hvert show fremhævet.
3. **Given** to shows samme dag for samme freelancer hos forskellige artister, **When** de vises, **Then** er de markeret som en dobbeltbooking.

### Edge Cases

- En artist med mange shows i bemandingen. Rækkerne vises stadig i bidder som i dag (004), og "Fold alle ud" gælder kun de viste.
- En handling i et udfoldet show fejler. Fejlen står i det udfoldede show, og det forbliver foldet ud.
- Et agent-tilføjet show matcher to shows i en import. Koordinatoren vælger det rigtige, som ved mulige match i dag (002).
- Et agent-tilføjet show, som en runde ikke nåede at behandle. Det kommer med i næste runde som "Ikke løst" (003 FR-023).
- Et show med både ny dato og ny tid. Det har begge mærker.
- Et filter, der ikke rammer noget show. Listen siger det tydeligt, og fluebenet til at fravælge alle er slået fra.
- Et show over nytår (start 31.12, slut 01.01). Det hører til året og sæsonen for startdatoen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: En artists bemanding MUST vise hvert show som én række, der er sammenfoldet som standard, med dato, ugedag, tid, by, venue, bemandingsstatus og antal svar (Kan, Kan ikke, mangler svar). En udfoldet række MUST have alle bemandingens handlinger fra i dag.
- **FR-002**: Rækkerne MUST kunne foldes ud og sammen én ad gangen og alle på én gang. Et link til et bestemt show MUST åbne siden med det show foldet ud.
- **FR-003**: Importens forhåndsvisning, showlisten, svar-matrixen og en artists bemanding MUST kunne filtreres på år og sæson (Sommer = startdato maj–september, Vinter = resten). Filtre MUST stå i URL'en.
- **FR-004**: Importens forhåndsvisning MUST kunne tage alle viste shows ud af runden med ét flueben. Kun de viste shows påvirkes.
- **FR-005**: Shows MUST vise mærkerne "Ny dato" (nyt show), "Ændret dag" (startdato ændret), "Bekræftet tid" (tid fra tom eller ikke-klokkeslæt til klokkeslæt) og "Ændret tid" (klokkeslæt til andet klokkeslæt) overalt, hvor ændringsmærker vises i dag, også i mails og print. Mærkerne afledes af ændringerne; ingen sætter dem i hånden.
- **FR-006**: Agenten for en artist, den ansvarlige koordinator og administratorer MUST kunne tilføje et show som en rettelse af typen "nyt show". Showet MUST stå i Back Office med det samme, markeret "Ikke i SystemOne endnu", og i den ansvarlige koordinators "Ret i SystemOne". Back Office MUST aldrig oprette showet i SystemOne.
- **FR-007**: En import, der indeholder et show, som matcher et agent-tilføjet show, MUST lukke rettelsen uden dublet og uden ny ændring at godkende. En afvist "nyt show"-rettelse MUST fjerne showet.
- **FR-008**: Svar-matrixen MUST kunne søge på en freelancer og vise deres shows på tværs af artister med deres svar fremhævet og dobbeltbookinger markeret.

### Rettigheder

| Handling | Administrator | Ansvarlig koordinator | Agent for artisten | Medarbejder | Freelancer |
|----------|---------------|-----------------------|--------------------|-------------|------------|
| Folde bemandingens shows ud og filtrere | Ja | Ja | Ja | Ja | Nej |
| Tage filtrerede shows ud af runden | Ja | Ja | Nej | Ja | Nej |
| Tilføje et nyt show | Ja | Ja | Ja | Nej | Nej |
| Søge på freelancer på tværs af artister | Ja | Ja | Ja | Ja | Nej |

### Key Entities

- **Rettelse** (udvidet): Kan være af typen "nyt show" med alle showets felter. Lukkes af en matchende import eller afvises.
- **Show** (udvidet): Om det er tilføjet i Back Office og endnu ikke findes i SystemOne.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En produktionsansvarlig kan se status og antal ja og nej for 20 shows på én skærm uden at scrolle.
- **SC-002**: Koordinatoren kan tage alle shows i et givent år ud af runden med højst 3 klik.
- **SC-003**: En agent kan tilføje et show på under 1 minut, og det står i koordinatorens "Ret i SystemOne" med det samme.
- **SC-004**: En produktionsansvarlig kan se, om en freelancer allerede er booket en given dag, på under 10 sekunder.
- **SC-005**: 0 agent-tilføjede shows bliver til dubletter efter næste import.
- **SC-006**: I brugertesten forstår mindst 4 ud af 5 testpersoner mærkerne "Ny dato", "Ændret dag" og "Bekræftet tid" uden forklaring.

## Assumptions

- **Bekymringen om shows, der hober sig op**, er allerede dækket: en import med den rettede værdi lukker rettelsen uden ny godkendelse (002 US5 scenarie 10, "forhåndsgodkendte rettelser"), og en runde, der springes over, sender resterne videre (004 US2). Fravalg per år (US2) mindsker yderligere, hvad der sendes ud.
- **Uden for scope**:
  - Tour som begreb og filter. Det er en ny funktion, der tages op senere.
  - Notifikationsindstillinger og SMS.
  - Synlighed i SystemOne. Det kræver en ny aftale med freelancerne om, at man først er hyret ved besked, og constitution I forbyder Back Office at gøre shows offentlige. Genbesøges, når SystemOne får segmentering i 2027.
- **Brugertest** udføres af gruppen på den færdige feature med kunden; resultatet bruges til SC-006 og eventuelle rettelser. Det er ikke en del af koden.
- "Mangler svar" på rækken samler "Afventer svar" og "Ledig (intet svar)", som svar-matrixen gør (004).
- Sæson er afledt af startdatoen (Sommer = maj–september), fordi SystemOne ikke har et sæsonfelt.
