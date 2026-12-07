# Feature Specification: Overblik, spring runden over, historik og meget data

**Feature Branch**: `main` (ingen egen branch, efter aftale)

**Created**: 2026-12-07

**Status**: Implemented

**Input**: User description: "1. Som produktionsansvarlig mangler jeg et godt overblik over mine artister, deres shows og hvem der har sagt ja/nej uden for en uge-runde. 2. Som produktionsansvarlig skal jeg kunne springe en uge-runde over, og så går showsne videre til næste runde, hvor jeg kan vælge og sende dem. Det skal gemmes i en historik, og runden generelt skal have en historik, hvor jeg kan se, hvordan ugen gik. 3. Produktionsansvarlig mangler generelt et bedre, overskueligt overblik. 4. UI'en tager ikke højde for, at systemet skal have meget data. Det er lavet til lidt data og skal gennemgås grundigt."

**Kilder**: constitution v3.0.0 (I: processen må ikke hænge, korrekthed; II: én kilde; IV: små filer); 002-shows (runden, FR-033 "spring over"); 003-bemanding (FR-021 trin 7, FR-023 "Ikke løst", FR-029 faner).

## Clarifications

### Session 2026-12-07

- Q: Hvornår kan en runde springes over? → A: På ethvert trin, også efter "Send til agenter". Artister, der ikke er sendt til produktion, går videre til næste runde, hvor de kan vælges og sendes igen. Det, der er sendt til produktion, bliver i bemandingen.
- Q: Hvad sker der med ændringer, agenten ikke har tjekket, når en sendt runde springes over? → A: De står igen som godkendt og ikke sendt med det samme, så agenten ikke har en opgave for en runde, der er sprunget over. Tjekkede ændringer, videresendte artister og åbne agentrettelser flytter med ind i næste runde, når den åbner (som "Ikke løst", 003 FR-023).
- Q: Gemmes der en begrundelse? → A: Ja, valgfri, højst 500 tegn. Den står i historikken med hvem og hvornår.
- Q: Hvad viser historikken for en runde? → A: En tidslinje (hvem gjorde hvad hvornår), tal for ugen, artisterne og deres shows og bemandingssvarene for rundens shows.
- Q: Hvad er overblikket for den produktionsansvarlige? → A: En svar-matrix: kommende shows for mine (eller alle) artister med hver freelancers svar som korte mærker, filtrerbar på artist, svar og periode, uafhængigt af runden. Bemanding og Overblik viser desuden tal for mine artister.
- Q: Hvad betyder "meget data"? → A: Lister, der vokser uden grænse (shows, freelancere, en freelancers shows, runder, svar-matrixen), hentes side for side fra serveren med søgning og filtre. Lange, men afgrænsede lister (artister, opgaver) får søgning. Lange arbejdsflader (bemandingen for én artist) vises i bidder. Vælgere med ca. 500 freelancere søger på serveren.

### Session 2026-12-07 (2): Analyse

Uafhængige reviews af backend og frontend. Rettet ved rodårsagen:

- **K1 (backend)**: En import uden nyt lukkede en runde med flyttede rester som "ajourført", og resterne gik tabt (SC-004). → A: En runde er kun stille, når den heller ikke selv rummer rester.
- **K1 (frontend)**: Søgning med mellemrum gav 400, fordi browseren sender mellemrum som `+`. → A: `q` tillader reserverede tegn i kontrakten.
- **M2**: En afvist agentrettelse i en sprunget runde gav agenten et tjek-up for en runde, der var slut. → A: Ændringen venter godkendt og ikke sendt til næste runde.
- **L3**: En flyttet artist stod som "sendt videre" to gange i historikken. → A: Flyttede artister markeres (`moved_from`).
- **Gennemgang og tjek-up** kunne miste en ventende ændring for en artist med mange års shows. → A: De henter kun shows med åbne ændringer (`pending`).
- **Mails** (brugerens ønske undervejs): alle mails sendes som tekst og HTML i ét layout i The Bank Lives design, med al dynamisk tekst escapet (T055).
- **Frontend**: forældede svar i lister, links til sendte shows i bemandingen, sider forbi slutningen, enheden i tallene, en kompakt svar-matrix, fokus i "Spring over", stille farver i historikken og én artistliste i en lukket runde.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Svar-matrix: mine artister, deres shows og hvem der har sagt ja og nej (Priority: P1)

**Som** produktionsansvarlig **vil jeg** se alle kommende shows for mine artister med hver freelancers svar på én skærm, **så** jeg ved, hvem der kan hvornår, uden at åbne runden eller hvert show.

**Independent Test**: Med to artister, hvor jeg er produktionsansvarlig for den ene: åbn Bemanding → "Shows og svar". Kun min artists shows vises som standard. Filtrér på "Kan ikke": kun shows med en afvisning vises. Skift til "Alle": begge artister vises.

**Acceptance Scenarios**:

1. **Given** kommende shows med freelancere, **When** jeg åbner svar-matrixen, **Then** vises én kompakt række per show i datoorden med dato, artist, setup, venue, by, bemandingsstatus og antal per svar (Kan, Kan ikke, Afventer, Ledig (intet svar), Ikke spurgt), med navnene på dem, der har sagt nej eller mangler at svare (relationen ved navnet).
2. **Given** filtrene "Mine", artist, svar og periode, **When** jeg vælger dem, **Then** vises kun de shows, der passer, og filtrene står i URL'en.
3. **Given** mange shows, **When** listen vises, **Then** hentes én side ad gangen med antal i alt.
4. **Given** et show i matrixen, **When** jeg vælger det, **Then** åbnes showet i bemandingen, hvis det er sendt til produktion, ellers showsiden.

---

### User Story 2 - Spring en runde over på ethvert trin (Priority: P1)

**Som** koordinator eller produktionsansvarlig **vil jeg** kunne springe ugens runde over, også efter afsendelse til agenterne, **så** det, der ikke blev til noget i denne uge, går videre til næste runde, hvor jeg kan vælge og sende det.

**Independent Test**: Send en runde til agenterne med to artister. Lad den ene agent godkende, og send artisten videre. Spring runden over med begrundelsen "Ferie". Bekræft: runden er "Sprunget over" med begrundelsen, agentens opgave for den anden artist er væk, og den anden artists ændringer er godkendt og ikke sendt. Åbn næste runde: den videresendte artist står "Klar til produktion", og den anden kan sendes til agenten igen.

**Acceptance Scenarios**:

1. **Given** en åben runde på ethvert trin, **When** jeg springer den over med eller uden begrundelse, **Then** lukkes runden som "Sprunget over" med hvem, hvornår og begrundelse, og hændelsen logges.
2. **Given** ændringer, agenten ikke har tjekket, **When** runden springes over, **Then** er de straks godkendt og ikke sendt, og agentens opgave forsvinder.
3. **Given** tjekkede ændringer, videresendte artister og åbne agentrettelser for artister, der ikke er sendt til produktion, **When** næste runde åbner (eller allerede er åben), **Then** står de i den med samme status (som 003 FR-023).
4. **Given** en artist, der er sendt til produktion, **When** runden springes over, **Then** bliver artistens shows i bemandingen uændret.
5. **Given** en begrundelse over 500 tegn, **When** jeg springer over, **Then** afvises det.

---

### User Story 3 - Historik: hvordan gik ugen (Priority: P2)

**Som** koordinator eller produktionsansvarlig **vil jeg** åbne en tidligere runde og se, hvordan ugen gik, **så** jeg kan følge op og forklare, hvad der skete.

**Independent Test**: Kør en runde til trin 7, send én artist til produktion, og spring runden over. Åbn den fra Historik. Bekræft tidslinjen (åbnet, trin godkendt, sendt videre, sendt til produktion, sprunget over med begrundelse), tallene, artisterne med deres shows og bemandingssvarene for de shows, der kom til produktion.

**Acceptance Scenarios**:

1. **Given** en lukket runde, **When** jeg åbner den, **Then** vises en tidslinje med hvem og hvornår for: åbnet, hvert godkendt trin, hver artist sendt videre og til produktion, og lukningen med udfald og begrundelse.
2. **Given** en lukket runde, **When** jeg åbner den, **Then** vises tal for ugen: antal artister, ændringer per slags, agentrettelser og overskredne tjek-ups.
3. **Given** en lukket runde, **When** jeg åbner den, **Then** vises hver artist med sin status ved lukningen og de shows, der var med, og for hvert show bemandingssvarene, som de er nu.
4. **Given** en runde, hvis rester er flyttet til en ny runde, **When** jeg åbner den gamle, **Then** viser den stadig, hvordan den så ud ved lukningen.
5. **Given** mange runder, **When** jeg åbner Historik, **Then** hentes én side ad gangen, og udfaldet viser begrundelsen for en runde, der er sprunget over.

---

### User Story 4 - Et overskueligt overblik for den produktionsansvarlige (Priority: P2)

**Som** produktionsansvarlig **vil jeg** se tal for mine artister øverst i Bemanding og på Overblik, **så** jeg straks ved, hvad der venter.

**Acceptance Scenarios**:

1. **Given** mine artister, **When** jeg åbner Bemanding eller Overblik, **Then** står antal shows til godkendelse, klar til afsendelse og "Find afløser", og antal freelancere, der afventer svar eller er ledige uden svar, med links til det filtrerede.
2. **Given** ingen artister, hvor jeg er produktionsansvarlig, **When** jeg åbner Overblik, **Then** vises bemandingsblokken ikke.

---

### User Story 5 - Systemet kan bære meget data (Priority: P1)

**Som** medarbejder **vil jeg** kunne arbejde i systemet med flere års shows, hundredvis af freelancere og mange runder, **så** siderne er hurtige og til at finde rundt i.

**Acceptance Scenarios**:

1. **Given** tusindvis af shows, **When** jeg åbner Shows, **Then** vises kommende shows som standard, én side ad gangen, med søgning (artist, venue, by, setup), periode (kommende, tidligere, alle) og de eksisterende filtre.
2. **Given** 500+ freelancere, **When** jeg åbner Freelancere, **Then** kan jeg søge på navn, mail og telefon og filtrere på status, én side ad gangen.
3. **Given** en freelancer med mange shows, **When** jeg åbner freelanceren, **Then** vises kommende shows som standard med valg af tidligere eller alle, én side ad gangen.
4. **Given** en vælger af freelancere (tilføj til show eller setup, skift), **When** jeg skriver, **Then** søges der på serveren, og kun aktive freelancere, der ikke allerede er med, kan vælges.
5. **Given** en artist med mange shows til bemanding, **When** jeg åbner bemandingen, **Then** vises showene i bidder med "Vis flere", og "Godkend alle" godkender stadig præcis de shows, der venter, som siden har hentet.
6. **Given** mange artister, **When** jeg åbner Artister, **Then** kan jeg søge på navn.

### Edge Cases

- En runde springes over, mens ingen ny runde er åben. Resterne venter i den sprungne runde og flytter ind i næste runde, når den åbner (mandag eller ved import).
- En runde springes over, mens næste uges runde allerede er åben. Resterne flytter ind i den med det samme.
- En aktiv runde, der har fået rester fra en tidligere runde, springes over. Resterne flytter videre til næste runde igen.
- En side ud over den sidste (fx efter et filter): listen er tom, og man kan gå tilbage. Et nyt filter starter altid på side 1.
- En tjekket ændring flyttes, mens en nyere import har en ventende ændring af samme felt. Kun ikke-tjekkede ændringer nulstilles, så der aldrig står to ventende ændringer af samme felt.
- Runder lukket før denne ændring har ingen gemt status ved lukningen. De vises ud fra de data, der er tilbage, som før.

## Requirements *(mandatory)*

### Functional Requirements

**Spring over og historik**

- **FR-001**: Interne MUST kunne springe en åben runde over på ethvert trin med en valgfri begrundelse (1–500 tegn). Runden MUST lukkes som "Sprunget over" med hvem, hvornår og begrundelse, og hændelsen MUST logges.
- **FR-002**: Når en sendt runde springes over, MUST rundens ændringer, som agenten ikke har tjekket, straks stå som godkendt og ikke sendt. Tjekkede ændringer, videresendte artister og åbne agentrettelser for artister, der ikke er sendt til produktion, MUST flyttes ind i den aktive runde, så snart der er en (som 003 FR-023). Artister sendt til produktion MUST blive i bemandingen.
- **FR-003**: Når en runde lukkes (afsluttet, ajourført, sprunget over eller ikke løst), MUST dens artister med tilstande og tal og dens agentrettelser gemmes, som de var, så historikken ikke ændrer sig, når resterne flytter.
- **FR-004**: En runde MUST kunne vises med tidslinje, tal for ugen, artister med deres shows og bemandingssvar per show (FR-003). Svarene MUST være de aktuelle.
- **FR-005**: Historik MUST vise runderne én side ad gangen, nyeste først, med udfald og begrundelse.

**Overblik for den produktionsansvarlige**

- **FR-006**: Interne MUST kunne se kommende, ikke-aflyste shows med freelancere og svar på tværs af artister (svar-matrix), filtreret på "mine artister" (produktionsansvarlig er brugeren), artist, svar (mindst én aktiv freelancer har: Kan ikke, mangler svar, ikke spurgt eller Kan), periode (fra og til) og fritekst, én side ad gangen.
- **FR-007**: Bemanding og Overblik MUST vise antal shows til godkendelse, klar til afsendelse og "Find afløser" og antal freelancere, der afventer svar eller er ledige uden svar, for mine artister, med links til det filtrerede.

**Meget data**

- **FR-008**: Shows, freelancere, en freelancers shows, runder og svar-matrixen MUST hentes side for side fra serveren (højst 200 per side, standard 50) med antal i alt. Filtre, søgning og side MUST stå i URL'en, og et nyt filter MUST starte på side 1.
- **FR-009**: Shows MUST som standard vise kommende shows og kunne vise tidligere (nyeste først) eller alle. Fritekst MUST søge i artist, setup, venue og by.
- **FR-010**: Freelancere MUST kunne søges på navn, mail og telefon og filtreres på aktiv eller deaktiveret. En freelancer MUST kunne hentes alene, så dens side ikke henter alle freelancere.
- **FR-011**: Vælgere af freelancere MUST søge på serveren og kun tilbyde aktive freelancere.
- **FR-012**: Bemandingen for én artist MUST vise showene i bidder ("Vis flere"). Masseafhandlinger MUST stadig kun ramme de shows, siden har hentet og viser som ventende.
- **FR-013**: Artister MUST kunne søges på navn.
- **FR-014**: Databasen MUST have indekser til de forespørgsler, listerne og runden laver (fx ændringer per runde og per show).

### Rettigheder

| Handling | Administrator | Medarbejder | Freelancer |
|----------|---------------|-------------|------------|
| Springe en runde over | Ja | Ja | Nej |
| Se historik, svar-matrix og tal | Ja | Ja | Nej |

### Key Entities

- **Runde** (udvidet): Begrundelse ved "Sprunget over", hvornår resterne er flyttet videre, og et øjebliksbillede af artister og agentrettelser ved lukningen.

## Success Criteria *(mandatory)*

- **SC-001**: En produktionsansvarlig kan se, hvem der har sagt nej til mine kommende shows, med højst 2 klik fra menuen.
- **SC-002**: Shows-, Freelancere- og svar-matrix-siden svarer under 1 sekund med 10.000 shows og 1.000 freelancere, fordi højst én side hentes.
- **SC-003**: 100 % af runder, der springes over, står i historikken med hvem, hvornår og eventuel begrundelse.
- **SC-004**: 0 ændringer går tabt, når en runde springes over: hver ændring ender godkendt og ikke sendt, i næste runde eller i bemandingen.

## Assumptions

- "Produktionsansvarlig" i brugerens beskrivelse dækker den medarbejder, der arbejder med runden og bemandingen. Rettighederne er som i 002 og 003: alle interne.
- Artister (ca. 40–200) og opgaver hentes fortsat samlet; de får søgning, ikke sider.
- **Uden for scope**: eksport, statistik på tværs af runder, virtuel rulning.
