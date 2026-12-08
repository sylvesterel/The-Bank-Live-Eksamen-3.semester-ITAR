# Feature Specification: Afsendelse per agent, print af tourplan og overtag tjek-up

**Feature Branch**: `main` (ingen egen branch, efter aftale)

**Created**: 2026-12-08

**Status**: Implemented

**Input**: User description: "Når koordinator er i gang med en uge-runde og skal sende til agenter, skal sektioner opdeles per agent, og man trykker send per sektion. Der skal også laves en print-funktion, som laver et PDF-print, der ligner tourplan-PDF'en (Ella Augusta – Band & Crew). Én per artist, med honorar. Så kan admin få rettelser på papir og selv lave rettelserne. Der skal være en 'Overtag tjek-up', hvor koordinatoren overtager agentens tjek-up."

**Kilder**: constitution v3.0.0 (I: mennesket bevares, korrekthed, processen må ikke hænge; III: rollebaseret adgang); 002-shows (US5 agentens tjek-up, FR-024/FR-025 "Send til agenter", US5 scenarie 6 "en kollega kan godkende"); tourplan-PDF "Ella Augusta – Band & Crew" (visuel reference for printet).

## Clarifications

### Session 2026-12-08

- Q: Hvornår er trin 4 "Send til agenter" godkendt, når der sendes per sektion? → A: Når den sidste sektion er sendt, så ingen artist er klar længere. Er ingen artist klar, godkender én knap trinnet som før (002 analyse L2).
- Q: Hvad med artister uden agent? → A: De står i deres egen sektion "Uden agent" og kan sendes som før (002 FR-025). Tjek-up'en står uden agent, til koordinatoren vælger en agent eller overtager den.
- Q: Hvad indeholder printet? → A: Artistens kommende, ikke-aflyste shows som i tourplan-PDF'en (dag, dato, tid, venue, by, setup, noter, status) plus honorar, med mærker for nye, ændrede, manglende og tilbagevendte shows, ændrede felter fremhævet og tomme rækker til datoer skrevet i hånden. Printet er til interne (agenten), så honorar må stå (constitution I gælder band, crew og produktion).
- Q: Hvordan bliver det en PDF? → A: Browserens print ("Gem som PDF"). Siden er sat op til A4 på tværs med sidefod som PDF'en.
- Q: Hvem kan overtage en tjek-up? → A: Den ansvarlige koordinator og administratorer, som ved "Ret i SystemOne". Kun en sendt tjek-up, som agenten ikke har godkendt.
- Q: Hvad sker der, når en tjek-up overtages? → A: Opgaven skifter ansvarlig fra agenten til den, der overtog. Agenten får ingen ny mail, heller ikke hvis artisten skifter agent. Den, der overtog, retter og godkender på tjek-up-siden, og det registreres med navn som i dag. Næste afsendelse for artisten går til agenten igen.
- Q: Kan en overtagelse gives tilbage? → A: Nej, ikke i denne omgang.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Send til agenterne én agent ad gangen (Priority: P1)

**Som** koordinator **vil jeg** se de klare artister samlet per agent og sende til én agent ad gangen, **så** jeg kan tage agenterne i den rækkefølge, der passer, og se, hvem der har fået hvad.

**Independent Test**: Sæt agent A på to artister og agent B på én. Kør runden til trin 4. Bekræft tre artister i to sektioner. Send sektion A: kun A's artister sendes, og A får mails; trin 4 er stadig aktivt. Send sektion B: trin 4 er godkendt, og runden står på trin 5.

**Acceptance Scenarios**:

1. **Given** trin 4 er aktivt, **When** koordinatoren åbner trinnet, **Then** står de klare artister i én sektion per agent (og "Uden agent"), med ændringernes antal og en knap per sektion.
2. **Given** en sektion, **When** koordinatoren sender den, **Then** sendes kun den agents klare artister, kun den agent får mails, og sektionen står som sendt med artisternes status.
3. **Given** at andre sektioner stadig har klare artister, **When** en sektion sendes, **Then** er trin 4 stadig aktivt.
4. **Given** den sidste sektion med klare artister, **When** den sendes, **Then** er trin 4 godkendt af den, der sendte.
5. **Given** ingen klare artister, **When** koordinatoren trykker "Send til agenter", **Then** godkendes trin 4 som før.
6. **Given** en agent uden klare artister (fx sendt i en anden fane), **When** sektionen sendes, **Then** afvises det med en forklaring, og intet sendes.

---

### User Story 2 - Print artistens tourplan med honorar (Priority: P1)

**Som** koordinator **vil jeg** printe én artists tourplan, som den ser ud i tourplan-PDF'en, med honorar og de nye ændringer markeret, **så** en agent, der arbejder på papir, kan skrive sine rettelser på den.

**Independent Test**: Åbn trin 4 eller en tjek-up, og vælg "Print" ved en artist. Bekræft en side på tværs med logo, artistens navn, tabellen med dag, dato, tid, venue, by, setup, noter, status og honorar, mærket "Ny" ved nye shows, og sidefod med dato og side.

**Acceptance Scenarios**:

1. **Given** en artist, **When** koordinatoren vælger "Print", **Then** åbnes artistens tourplan i en ny fane, og browserens print-dialog åbnes, så den kan gemmes som PDF.
2. **Given** shows med ventende ændringer, **When** tourplanen printes, **Then** har nye shows mærket "Ny", ændrede "Ændret", manglende "Mangler" og tilbagevendte "Tilbage", og de ændrede felter er fremhævet.
3. **Given** aflyste shows, **When** tourplanen printes, **Then** står de ikke med.
4. **Given** en tourplan, **When** den printes, **Then** er der tomme rækker til sidst til datoer skrevet i hånden.

---

### User Story 3 - Overtag en agents tjek-up (Priority: P1)

**Som** koordinator **vil jeg** overtage en agents tjek-up, **så** jeg selv kan indtaste rettelserne fra papiret og godkende, uden at opgaven hænger hos agenten.

**Independent Test**: Send en artist til agenten. Vælg "Overtag" ved artisten i runden. Bekræft, at tjek-up'en åbnes, at opgaven nu er koordinatorens og ikke agentens, og at runden viser, hvem der overtog. Ret et felt og godkend: rettelsen står i "Ret i SystemOne", og godkendelsen er registreret med koordinatorens navn.

**Acceptance Scenarios**:

1. **Given** en sendt tjek-up, som agenten ikke har godkendt, **When** koordinatoren overtager den, **Then** er koordinatoren ansvarlig for opgaven, agenten har den ikke længere, og overtagelsen logges.
2. **Given** en overtaget tjek-up, **When** artisten skifter agent, **Then** sendes ingen tjek-up-mail.
3. **Given** en overtaget tjek-up, **When** den, der overtog, retter og godkender, **Then** virker det som agentens tjek-up (002 US5) og registreres med deres navn.
4. **Given** en medarbejder, der hverken er ansvarlig koordinator eller administrator, **When** de forsøger at overtage, **Then** afvises det (403).
5. **Given** en artist uden åben tjek-up, **When** nogen forsøger at overtage, **Then** afvises det (409).
6. **Given** en overtaget tjek-up er godkendt, **When** artisten sendes til agenterne i en senere runde, **Then** går den nye tjek-up til agenten igen.

### Edge Cases

- En sektion sendes, mens en anden fane allerede har sendt den. Afvises med 409; siden henter runden igen.
- En import ændrer et felt, der afventer agenten i en overtaget tjek-up. Ændringen går tilbage til koordinatoren som før (002 FR-014); sendes den igen, går den til agenten.
- Den, der overtog, deaktiveres. Tjek-up'en falder tilbage til agenten (eller "uden agent").
- En artist uden agent sendes og overtages. Opgaven er koordinatorens, og "Vælg agent" forsvinder.
- En artist med mere end 200 kommende shows. Printet viser de første 200 og siger tydeligt, at resten mangler.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Trin 4 MUST vise de artister, der er med i runden, grupperet per aktiv agent, med en sektion "Uden agent" for artister uden aktiv agent.
- **FR-002**: Interne MUST kunne sende én sektion: kun de klare artister, hvis aktive agent er sektionens (eller som ingen har), sendes, og kun den agent får mails (002 FR-025).
- **FR-003**: Trin 4 MUST godkendes, når en afsendelse efterlader ingen klare artister, med hvem og hvornår. Uden klare artister MUST én afsendelse godkende trinnet (002 analyse L2).
- **FR-004**: En sektion uden klare artister MUST afvises med 409 uden at sende noget.
- **FR-005**: Interne MUST kunne printe én artists kommende, ikke-aflyste shows i tourplan-PDF'ens form med honorar, ændringsmærker, fremhævede ændrede felter, tomme rækker til håndskrift og sidefod med dato og sidetal.
- **FR-006**: Den ansvarlige koordinator og administratorer MUST kunne overtage en artists åbne tjek-up (sendt og ikke godkendt). Overtagelsen MUST logges.
- **FR-007**: En overtaget tjek-up MUST have den, der overtog, som ansvarlig i opgaver og runde, indtil den er godkendt. Et agentskifte MUST ikke sende tjek-up-mail for den.
- **FR-008**: Næste afsendelse af en artists ændringer MUST gå til artistens agent, uanset en tidligere overtagelse.

### Rettigheder

| Handling | Administrator | Ansvarlig koordinator | Medarbejder | Freelancer |
|----------|---------------|-----------------------|-------------|------------|
| Sende en sektion til agenter | Ja | Ja | Ja | Nej |
| Printe en artists tourplan med honorar | Ja | Ja | Ja | Nej |
| Overtage en tjek-up | Ja | Ja | Nej | Nej |

### Key Entities

- **Ændring** (udvidet): Hvem der har overtaget tjek-up'en for den, hvis nogen. Nulstilles, når ændringen sendes til agenten igen.

## Success Criteria *(mandatory)*

- **SC-001**: Koordinatoren kan sende til én agent med 1 klik fra trin 4.
- **SC-002**: En artists tourplan kan printes med højst 2 klik fra runden eller tjek-up'en.
- **SC-003**: 0 tjek-ups hænger hos en agent, der arbejder på papir: koordinatoren kan overtage dem med 1 klik.

## Assumptions

- "Admin" i brugerens beskrivelse dækker administratorer og den ansvarlige koordinator, som i "Ret i SystemOne".
- Printet laves i browseren. En PDF-generator på serveren er unødvendig, fordi browserens "Gem som PDF" giver samme resultat.
- **Uden for scope**: at give en overtagelse tilbage, print af flere artister på én gang, og print til band og crew uden honorar (udsendelsesfeaturen).
