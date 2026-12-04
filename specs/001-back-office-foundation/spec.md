# Feature Specification: Fundament for The Back Office (login, brugerhåndtering, dashboard)

**Feature Branch**: `001-back-office-foundation`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Fundamentet for The Back Office: Docker-opsætning, grundelementer i database (3NF), frontend og backend. Fungerende login-side for medarbejdere og freelancere med forskellige rettigheder. Medarbejdere logger ind med Microsoft (lokal dev-bypass i stedet for Entra ID indtil videre), freelancere logger ind med TOTP. Brugerhåndtering: admin og normal medarbejder, samt håndtering af freelancere. Selve dashboardet (skal). Alt andet kommer senere." Præcisering: "Tanken er, at freelancer skriver deres e-mail, får en kode og kan logge ind. Altså ingen auth med password osv."

**Kilder**: ClickUp "{JSoN} consulting" → Krav i ClickUp (F2, F11, F12, T1–T6, T12–T15), User Stories, mødenoter 26/11; mockup i `docs/design/mockup` (kun visuel reference).

## Clarifications

### Session 2026-12-04

- Q: Hvordan logger freelancere ind? → A: Med en engangskode på mail. Freelanceren skriver sin mail og får en kode. Der er ingen password og ingen autentificeringsapp.
- Q: Skal deaktiverede freelancere slettes automatisk efter en periode (GDPR)? → A: Nej. Kun manuel sletning foretaget af en administrator, på anmodning eller ved behov.
- Q: Hvordan hænger artister, setups og freelancere sammen? → A: En artist er et projekt med ét eller flere setups (fx Band, Duo, Solo). Freelancere er knyttet til setups i et mange-til-mange-forhold, og en freelancer kan være med i flere setups under flere artister. Man inviterer ikke en freelancer til systemet: man opretter freelanceren under et setup.
- Q: Hvordan kommer artister og freelancere ind? → A: En medarbejder uploader et udtræk af kontaktpersoner med kolonnerne Artist, Navn, Email, Telefon og Relation. Artist-kolonnen har formen "Artist - Setup". Systemet opretter og opdaterer artister, setups og freelancere ud fra filen, efter at den, der uploader, har godkendt en forhåndsvisning. Ingen får besked.
- Q: Hvilke filformater? → A: Både .xlsx og .csv.
- Q: Hvad sker der, når en person ikke længere står under et setup i en ny upload? → A: Tilknytningen fjernes. Det vises i forhåndsvisningen og godkendes sammen med resten. Artister, der ikke er med i filen, røres ikke, og personer og artister slettes aldrig af importen.
- Q: Hvad med det fulde navn "Artist - Setup"? → A: Det gemmes uændret på hvert setup som setuppets SystemOne-navn, fordi den kommende show-CSV til tourplanerne bruger præcis den tekst som artistnavn.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Medarbejder logger ind og ser dashboardet (Priority: P1)

En medarbejder åbner The Back Office, vælger "Medarbejder" på login-siden og logger ind med sin Microsoft-konto (samme konto som Outlook og Teams). Efter login lander medarbejderen på dashboardet, som viser hvem der er logget ind, deres rolle og en navigation, der kun indeholder de sektioner, rollen har adgang til. Medarbejderen kan logge ud igen.

Under lokal udvikling findes Microsoft-login ikke endnu. Her bruges en lokal udviklings-login, der lader udvikleren logge ind som en allerede registreret medarbejder uden Microsoft. Den lokale login findes kun i udviklingsmiljøet.

**Why this priority**: Uden login og dashboard er der intet system at bygge videre på. Denne historie leverer også selve fundamentet: hele systemet kan startes lokalt, og der findes en første administrator.

**Independent Test**: Start systemet lokalt med én kommando, log ind som den første administrator via den lokale udviklings-login, se dashboardet med navn og rolle, og log ud.

**Acceptance Scenarios**:

1. **Given** et nyt udviklingsmiljø, **When** udvikleren starter systemet med én kommando, **Then** login-siden er tilgængelig, og der findes præcis én administrator, som er konfigureret ved opstart.
2. **Given** en registreret, aktiv medarbejder, **When** medarbejderen logger ind via Microsoft (eller den lokale udviklings-login), **Then** vises dashboardet med medarbejderens navn og rolle.
3. **Given** en person med en Microsoft-konto, der ikke er registreret som medarbejder, **When** personen forsøger at logge ind, **Then** afvises login med en neutral besked om at kontakte en administrator, og der oprettes ingen bruger.
4. **Given** en indlogget medarbejder, **When** medarbejderen trykker "Log ud", **Then** afsluttes sessionen, og beskyttede sider kræver nyt login.
5. **Given** systemet kører i produktionsmiljø, **When** nogen forsøger at bruge den lokale udviklings-login, **Then** findes den ikke og kan ikke aktiveres.

---

### User Story 2 - Administrator håndterer medarbejdere og roller (Priority: P2)

En administrator åbner brugerhåndteringen og registrerer en ny medarbejder med navn og arbejdsmail. Administratoren vælger rollen "Administrator" eller "Medarbejder". Administratoren kan senere ændre rollen eller deaktivere medarbejderen, når personen stopper.

**Why this priority**: Kun registrerede medarbejdere kan logge ind (se US1, scenarie 3), så holdet kan ikke komme i gang, før administratoren kan registrere dem.

**Independent Test**: Log ind som administrator, registrér en medarbejder, log ind som den nye medarbejder og bekræft, at personen ikke kan se brugerhåndteringen for medarbejdere. Deaktivér personen og bekræft, at login afvises.

**Acceptance Scenarios**:

1. **Given** en indlogget administrator, **When** administratoren registrerer en medarbejder med navn, arbejdsmail og rolle, **Then** kan medarbejderen logge ind med den mail.
2. **Given** en arbejdsmail, der allerede er registreret, **When** administratoren forsøger at registrere den igen (uanset store og små bogstaver), **Then** afvises det med en forklarende besked.
3. **Given** en indlogget administrator, **When** administratoren ændrer en medarbejders rolle, **Then** gælder den nye rolle fra medarbejderens næste handling.
4. **Given** en medarbejder er deaktiveret, **When** medarbejderen forsøger at logge ind eller bruge en eksisterende session, **Then** afvises adgangen.
5. **Given** der kun er én aktiv administrator, **When** nogen forsøger at deaktivere den administrator eller fjerne administratorrollen, **Then** afvises handlingen.
6. **Given** en indlogget almindelig medarbejder, **When** medarbejderen forsøger at registrere eller ændre medarbejdere (også ved at kalde systemet direkte uden om brugerfladen), **Then** afvises forespørgslen.

---

### User Story 3 - Medarbejder håndterer artister, setups og freelancere (Priority: P3)

En medarbejder åbner "Artister" og opretter et setup ved at skrive navnet, som det står i SystemOne, fx "Ella August - Band". Artisten "Ella August" oprettes automatisk, hvis den ikke findes. Under setuppet tilføjer medarbejderen personer med navn, mail, telefon og relation (fx "Trommeslager"). Findes mailen allerede som freelancer, knyttes den eksisterende freelancer til setuppet. Ellers oprettes en ny. Den samme freelancer kan være med i flere setups under flere artister.

På "Freelancere" ses alle freelancere med deres setups. Her kan oplysninger rettes, og freelancere kan deaktiveres. En administrator kan slette en freelancer permanent.

**Why this priority**: Freelancere kan ikke logge ind (US4), før de er oprettet. Artister og setups er grundlaget for alle senere funktioner om tourplaner og forespørgsler.

**Independent Test**: Log ind som medarbejder. Opret setuppet "Ella August - Band", tilføj en person, opret "Ella August - Duo", og tilføj samme mail dér. Bekræft, at der kun findes én freelancer med to setups. Fjern personen fra det ene setup, ret telefonnummeret, og deaktivér og genaktivér freelanceren.

**Acceptance Scenarios**:

1. **Given** en indlogget medarbejder (eller administrator), **When** medarbejderen opretter setuppet "Ella August - Band", **Then** findes artisten "Ella August" med setuppet "Band", og setuppets SystemOne-navn er "Ella August - Band".
2. **Given** et SystemOne-navn uden " - " eller med en tom del, **When** medarbejderen opretter setuppet, **Then** afvises det med en forklarende besked.
3. **Given** et setup, **When** medarbejderen tilføjer en person med en mail, der ikke findes, **Then** oprettes en freelancer og knyttes til setuppet med relationen.
4. **Given** en mail, der allerede tilhører en freelancer, **When** den tilføjes til et andet setup, **Then** knyttes den eksisterende freelancer til setuppet, og der oprettes ingen ny.
5. **Given** en mail, der tilhører en medarbejder, **When** den tilføjes til et setup, **Then** afvises det med en forklarende besked.
6. **Given** en freelancer i et setup, **When** medarbejderen fjerner personen fra setuppet, **Then** forsvinder tilknytningen, men freelanceren og personens andre tilknytninger består.
7. **Given** en deaktiveret freelancer, **When** freelanceren beder om en login-kode, **Then** sendes der ingen kode, og svaret er det samme som for en ukendt mail.
8. **Given** en indlogget administrator, **When** administratoren sletter en freelancer, **Then** fjernes freelancerens persondata og tilknytninger permanent i henhold til sletteregel (FR-023).
9. **Given** en indlogget almindelig medarbejder, **When** medarbejderen forsøger at slette en freelancer permanent, **Then** afvises handlingen.

---

### User Story 4 - Freelancer logger ind med kode på mail (Priority: P4)

En freelancer vælger "Freelancer" på login-siden og skriver sin mail. Systemet sender en 6-cifret engangskode til mailen. Freelanceren skriver koden og er logget ind. Der er intet password og ingen app. Efter login ser freelanceren sit eget overblik. Det er tomt indtil videre, fordi shows kommer i en senere feature.

**Why this priority**: Login for freelancere er "Should" i kravene (F11), og freelancere skal stadig kunne svare via mail og link uden login, når den funktion kommer. Det er derfor det sidste trin i fundamentet, men det er med, fordi rollemodellen skal være på plads fra start.

**Independent Test**: Registrér en freelancer (US3), bed om en kode på login-siden, læs koden i den lokale udviklingsmail, log ind, se freelanceroverblikket og bekræft, at medarbejdersider ikke kan nås.

**Acceptance Scenarios**:

1. **Given** en registreret, aktiv freelancer, **When** freelanceren skriver sin mail og beder om en kode, **Then** sendes en engangskode til mailen, og der vises en neutral besked: "Hvis mailen er registreret, har vi sendt en kode".
2. **Given** en mail, der ikke er registreret, **When** nogen beder om en kode, **Then** vises samme besked med samme svartid, og der sendes ingen mail.
3. **Given** en gyldig kode, **When** freelanceren skriver den, **Then** vises freelancerens eget overblik og intet andet, og koden kan ikke bruges igen.
4. **Given** en kode, der er udløbet, allerede er brugt eller er erstattet af en nyere kode, **When** den bruges, **Then** afvises login.
5. **Given** gentagne forkerte koder, **When** grænsen for mislykkede forsøg nås, **Then** bliver koden ugyldig, og der skal bedes om en ny.
6. **Given** en indlogget freelancer, **When** freelanceren forsøger at tilgå dashboardet for medarbejdere eller brugerhåndteringen (også direkte), **Then** afvises forespørgslen.

---

### User Story 5 - Medarbejder importerer artistudtræk (Priority: P5)

En medarbejder uploader et udtræk (.xlsx eller .csv) med en række per kontaktperson per setup: Artist ("Ella August - Band"), Navn, Email, Telefon og Relation. Systemet læser filen og viser en forhåndsvisning af, hvad der vil ske:
- nye artister og nye setups
- nye freelancere og freelancere, hvis navn eller telefon ændres
- tilknytninger, der tilføjes, får ny relation eller fjernes
- ugyldige rækker med rækkenummer og grund

Intet ændres, før medarbejderen godkender. Ved godkendelse gennemføres alt på én gang, og ingen får besked.

**Why this priority**: Importen sparer al manuel indtastning, men forudsætter datamodellen og reglerne fra US3.

**Independent Test**: Upload et eksempeludtræk med 3 setups under én artist og en person i to setups. Se forhåndsvisningen, godkend, og bekræft artister, setups, freelancere og tilknytninger. Upload samme fil igen: forhåndsvisningen viser 0 ændringer. Fjern en række, og upload: forhåndsvisningen viser én fjernet tilknytning.

**Acceptance Scenarios**:

1. **Given** en gyldig fil, **When** den uploades, **Then** vises en forhåndsvisning, og databasen er uændret.
2. **Given** en forhåndsvisning uden fejl, **When** medarbejderen godkender, **Then** oprettes og opdateres artister, setups, freelancere og tilknytninger i én samlet ændring.
3. **Given** den samme fil uploades igen, **When** forhåndsvisningen vises, **Then** er der 0 ændringer.
4. **Given** en person, der ikke længere står under et setup i filen, **When** filen godkendes, **Then** fjernes personens tilknytning til netop det setup. Artister og setups, der ikke er med i filen, røres ikke.
5. **Given** en fil med ugyldige rækker (manglende mail, ugyldig telefon, Artist uden " - ", medarbejdermail eller samme mail med forskellige navne), **When** den uploades, **Then** vises rækkerne med nummer og grund, og godkendelse er ikke mulig, før filen er rettet.
6. **Given** en fil, der ikke er .xlsx eller .csv, er større end 2 MB eller mangler en af kolonnerne, **When** den uploades, **Then** afvises den med en forklarende besked.
7. **Given** data ændres af en anden mellem forhåndsvisning og godkendelse, **When** medarbejderen godkender, **Then** afvises godkendelsen, og medarbejderen bedes uploade igen.
8. **Given** en freelancer, **When** freelanceren forsøger at importere, **Then** afvises forespørgslen.

---

### Edge Cases

- En medarbejder eller freelancer deaktiveres, mens personen er logget ind. Næste handling afvises, og personen sendes til login.
- En administrator forsøger at deaktivere sig selv eller fjerne sin egen administratorrolle, og personen er den sidste aktive administrator. Handlingen afvises.
- En mail findes allerede som medarbejder og registreres som freelancer, eller omvendt. Det afvises, så én mail kun hører til én bruger.
- En freelancer beder om flere koder i træk. Kun den nyeste kode virker, og efter grænsen for anmodninger (FR-012) sendes der ikke flere koder for en periode.
- Mailen med koden når ikke frem. Freelanceren kan bede om en ny kode, når grænsen for anmodninger tillader det, og ellers kontakte sin produktionsleder.
- En session udløber midt i en handling. Brugeren sendes til login og mister ikke andet end den ikke-gemte handling.
- Den lokale udviklings-login er slået til ved en fejl i et produktionsmiljø. Systemet nægter at starte.
- Et artistnavn indeholder selv " - ". Navnet deles ved den sidste " - ", så "Jens - Hansen - Band" bliver artisten "Jens - Hansen" og setuppet "Band".
- Samme person står flere gange under samme setup i filen med samme data. Dubletten ignoreres. Med forskellig relation er det en ugyldig række.
- En deaktiveret freelancer står i filen. Tilknytningerne opdateres, men freelanceren forbliver deaktiveret.
- Kolonnenavnene står i en anden rækkefølge eller med andre store og små bogstaver. Filen accepteres.

## Requirements *(mandatory)*

### Functional Requirements

**Fundament og drift**

- **FR-001**: Hele systemet (brugerflade, server og database) MUST kunne startes lokalt med én kommando på en ny maskine.
- **FR-002**: Ændringer i datastrukturen MUST ske gennem versionerede, gentagelige migrationer, så alle udviklere og miljøer har samme struktur.
- **FR-003**: Data MUST lagres normaliseret til tredje normalform (3NF): hver oplysning gemmes ét sted, og afledte eller gentagne værdier gemmes ikke.
- **FR-004**: Systemet MUST ved første opstart oprette en første administrator ud fra konfiguration, så det kan tages i brug uden manuel adgang til databasen.

**Login og sessioner**

- **FR-005**: Login-siden MUST lade brugeren vælge mellem "Medarbejder" og "Freelancer".
- **FR-006**: Systemet MUST ikke have passwords for nogen bruger. Medarbejdere logger ind med Microsoft/Office 365, og freelancere logger ind med en engangskode på mail.
- **FR-007**: Kun medarbejdere, som en administrator har registreret, og som er aktive, MUST kunne logge ind. Andre Microsoft-konti afvises.
- **FR-008**: I udviklingsmiljøet MUST en lokal udviklings-login erstatte Microsoft-login og lade udvikleren logge ind som en registreret, aktiv medarbejder. Den MUST være umulig at bruge i produktion, og systemet MUST nægte at starte i produktion, hvis den er slået til.
- **FR-009**: Udskiftningen fra lokal udviklings-login til rigtig Microsoft-login MUST kun kræve ændringer i login-delen, ikke i resten af systemet.
- **FR-010**: Freelancere MUST logge ind ved at skrive deres mail og derefter en 6-cifret engangskode, som systemet sender til mailen. En kode skal være uforudsigelig, gælder i 10 minutter, kan kun bruges én gang og bliver ugyldig, når der bedes om en ny kode til samme mail.
- **FR-011**: Koder MUST kun sendes til registrerede, aktive freelancere. Svaret på en anmodning MUST være det samme, uanset om mailen findes, er deaktiveret eller tilhører en medarbejder.
- **FR-012**: Login MUST være begrænset i antal. Højst 3 kodeanmodninger per mail per 15 minutter og højst 5 forkerte forsøg per kode, hvorefter koden bliver ugyldig. Derudover gælder en samlet grænse per afsender for både medarbejder- og freelancer-login.
- **FR-013**: Afsendelse af mail MUST ske gennem ét udskifteligt modul. I udviklingsmiljøet MUST mails fanges lokalt, så koden kan læses uden rigtig afsendelse. Koder MUST ikke kunne læses i logfiler.
- **FR-014**: Sessioner MUST udløbe efter 8 timers inaktivitet og MUST kunne afsluttes med "Log ud". Deaktivering af en bruger MUST afslutte vedkommendes adgang med det samme.

**Roller og adgang**

- **FR-015**: Systemet MUST have tre brugertyper: Administrator og Medarbejder (begge interne) samt Freelancer (ekstern).
- **FR-016**: Adgang MUST tjekkes på serveren for hver beskyttet handling og side efter tabellen "Rettigheder" nedenfor. At skjule noget i brugerfladen tæller ikke som beskyttelse.
- **FR-017**: En freelancer MUST kun kunne se sine egne data.

**Brugerhåndtering**

- **FR-018**: Administratorer MUST kunne registrere medarbejdere med navn, arbejdsmail og rolle, ændre roller og deaktivere eller genaktivere medarbejdere.
- **FR-019**: Systemet MUST forhindre, at der ikke længere er nogen aktiv administrator.
- **FR-020**: Freelancere MUST kun oprettes under et setup, enten manuelt (FR-032) eller ved import (US5). Medarbejdere og administratorer MUST kunne rette navn, mail og telefon og deaktivere eller genaktivere freelancere.
- **FR-021**: En mail MUST kun kunne høre til én bruger i hele systemet, uanset store og små bogstaver.
- **FR-022**: Persondata om freelancere MUST begrænses til navn, mail og telefon.
- **FR-023**: Kun administratorer MUST kunne slette en freelancer permanent. Sletning fjerner navn, mail, telefon og sessioner, så personen ikke kan genkendes. Sletteregel (GDPR): sletning sker manuelt, når freelanceren beder om det eller ikke længere skal bruges. Der er ingen automatisk sletning i denne feature.
- **FR-024**: Systemet MUST registrere sikkerhedshændelser: login (lykkedes eller mislykkedes), kodeanmodninger, log ud, rolleændringer, deaktivering og sletning. Hver hændelse gemmes med tidspunkt og hvem der udførte handlingen. Loggen må ikke indeholde koder eller hemmeligheder.

**Dashboard**

- **FR-025**: Efter login MUST interne brugere se dashboardet med deres navn, rolle, en "Log ud"-knap og en navigation, der kun viser sektioner, rollen har adgang til. I denne feature er sektionerne Overblik, Artister og Freelancere, og for administratorer også Medarbejdere.
- **FR-026**: Overblikket MUST i denne feature vise en tom tilstand, der fortæller, at indhold (shows, tourplaner, opgaver) kommer senere. Det må ikke vise opdigtede data.
- **FR-027**: Efter login MUST freelancere se deres eget overblik ("Mine shows") med deres navn, en "Log ud"-knap og en tom tilstand.
- **FR-028**: Udseendet MUST følge den visuelle retning i mockuppen (farver, typografi, logo og login med faneblade for Medarbejder og Freelancer). Dashboardets indhold i mockuppen er uden for scope.

**Artister, setups og import**

- **FR-029**: En artist MUST have et unikt navn. Et setup MUST høre til præcis én artist og have et navn, der er unikt under artisten, og et SystemOne-navn, der er unikt i hele systemet.
- **FR-030**: SystemOne-navnet MUST gemmes præcis som i kilden (kun mellemrum før og efter fjernes), fordi det er nøglen til at matche kommende show-data. Artist- og setupnavn læses ud af det ved at dele ved den sidste " - ". Mangler " - ", eller er en del tom, er navnet ugyldigt.
- **FR-031**: En freelancer MUST kunne være knyttet til mange setups under mange artister. Hver tilknytning har en relation (fx "Trommeslager"). Der kan højst være én tilknytning per setup og freelancer.
- **FR-032**: Interne MUST kunne:
  - oprette et setup ud fra et SystemOne-navn (artisten oprettes, hvis den ikke findes)
  - tilføje en person til et setup med navn, mail, telefon og relation (eksisterende freelancer genbruges ud fra mail, og en medarbejdermail afvises)
  - ændre relationen
  - fjerne en person fra et setup

  At fjerne en tilknytning sletter aldrig freelanceren.
- **FR-033**: Interne MUST kunne uploade ét udtræk som .xlsx eller .csv på højst 2 MB med kolonnerne Artist, Navn, Email, Telefon og Relation. Rækkefølge og store og små bogstaver i kolonnenavne er ligegyldige. Filtypen MUST kontrolleres ud fra indholdet, ikke kun filnavnet.
- **FR-034**: Upload MUST først give en forhåndsvisning uden at ændre data. Den viser:
  - nye artister og nye setups
  - nye freelancere og freelancere med ændret navn eller telefon
  - tilføjede tilknytninger, ændrede relationer og fjernede tilknytninger
  - ugyldige rækker med rækkenummer og grund
- **FR-035**: Godkendelse MUST kun være mulig uden ugyldige rækker. Den MUST gennemføre hele importen i én transaktion. Har data ændret sig siden forhåndsvisningen, MUST godkendelsen afvises.
- **FR-036**: Importen MUST matche freelancere på mail, setups på SystemOne-navn og artister på navn. For hvert setup i filen fjernes tilknytninger til personer, der ikke står i filen. Setups og artister, der ikke er i filen, røres ikke. Importen sletter aldrig freelancere, artister eller setups og ændrer ikke, om en freelancer er aktiv.
- **FR-037**: Hverken import eller manuel tilføjelse MUST sende besked til nogen.
- **FR-038**: En godkendt import MUST registreres som en sikkerhedshændelse med den, der uploadede. Filens indhold gemmes ikke.

### Rettigheder

| Handling | Administrator | Medarbejder | Freelancer |
|----------|---------------|-------------|------------|
| Se dashboard for interne | Ja | Ja | Nej |
| Se og registrere medarbejdere, ændre roller, deaktivere | Ja | Nej | Nej |
| Se og registrere freelancere, rette, deaktivere | Ja | Ja | Nej |
| Slette freelancer permanent | Ja | Nej | Nej |
| Se artister og setups, oprette setups, tilføje og fjerne personer | Ja | Ja | Nej |
| Importere artistudtræk | Ja | Ja | Nej |
| Se eget freelanceroverblik | Nej | Nej | Ja (kun egne data) |

### Key Entities *(include if feature involves data)*

- **Bruger**: Alle, der kan logge ind. Har mail (unik), navn, brugertype (intern eller freelancer), status (aktiv eller deaktiveret) og oprettelsestidspunkt.
- **Medarbejder**: En intern bruger, der logger ind med Microsoft. Hører til præcis én rolle. Har en reference til sin Microsoft-identitet, når rigtigt Microsoft-login kommer.
- **Rolle**: Administrator eller Medarbejder. Defineret ét sted og refereret fra medarbejdere.
- **Freelancer**: En ekstern bruger med telefonnummer ud over brugeroplysningerne.
- **Login-kode**: Engangskode til én freelancer. Gemmes ikke i klartekst og har udløbstidspunkt, antal forkerte forsøg og brugt-tidspunkt.
- **Session**: En aktiv indlogning. Hører til én bruger og har udløbstidspunkt.
- **Sikkerhedshændelse**: Hvem, hvad, hvornår og hvilken bruger handlingen gjaldt.
- **Artist**: Et projekt med et unikt navn. Har ét eller flere setups.
- **Setup**: En besætning under en artist (fx Band, Duo, Solo). Har et navn og et SystemOne-navn ("Artist - Setup"), som er nøglen til kommende show-data.
- **Tilknytning**: En freelancer i et setup med en relation (fx "Trommeslager"). Mange-til-mange mellem freelancere og setups.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En ny udvikler kan starte hele systemet lokalt med én kommando og nå login-siden på under 10 minutter fra en ny klon.
- **SC-002**: En registreret medarbejder kommer fra login-siden til dashboardet på under 30 sekunder.
- **SC-003**: En freelancer kommer fra login-siden til sit overblik på under 2 minutter, inklusive at hente koden i sin mail.
- **SC-004**: En administrator kan registrere en ny medarbejder eller freelancer på under 1 minut.
- **SC-005**: 100 % af forsøgene på at udføre en handling, som brugertypen ikke har ret til (tabellen "Rettigheder"), afvises af serveren, også når brugerfladen omgås.
- **SC-006**: Systemet gemmer 0 passwords for nogen bruger.
- **SC-007**: Efter 5 forkerte forsøg på en kode lykkes 0 yderligere login-forsøg med den kode.
- **SC-008**: Hver oplysning findes præcis ét sted i datastrukturen. Det skal kunne vises i en gennemgang af datamodellen mod 3NF.
- **SC-009**: Et udtræk med 500 rækker giver en forhåndsvisning på under 5 sekunder, og samme fil uploadet igen efter godkendelse giver 0 ændringer.

## Assumptions

- **"TOTP" betyder en engangskode på mail.** Ifølge præciseringen fra brugeren er "TOTP" i ClickUp F11 en engangskode sendt på mail, ikke en kode fra en autentificeringsapp.
- **Login-koden og mail-linket supplerer hinanden.** Constitution kræver, at freelancere kan læse og svare via mail og link uden at oprette en konto. Freelancere opretter ikke selv en konto: en medarbejder registrerer dem. Login med kode giver adgang til et samlet overblik. Svar via link (F9 og F13) kommer i en senere feature og må ikke kræve login.
- **Rigtig afsendelse og Microsoft-login kommer senere.** Rigtig mailafsendelse via Office 365 og rigtigt Microsoft/Entra ID-login implementeres i en senere feature. Indtil da fanges mails lokalt, og medarbejdere bruger den lokale udviklings-login. Systemet er derfor ikke klar til produktion efter denne feature.
- **Systemroller og jobfunktioner er adskilt.** Systemrollerne (Administrator og Medarbejder) styrer kun adgang. Jobfunktioner som koordinator, agent og produktionsleder, og rettigheder for hver artist (F12 "se alle artister"), kommer senere sammen med artister og shows.
- **Alle interne må håndtere artister og freelancere.** Både administratorer og medarbejdere må oprette setups, tilføje personer og importere, fordi produktionslederne er dem, der tilføjer freelancere ("Kontakt din produktionsleder"). Kun administratorer må slette en freelancer permanent.
- **Ingen ejerskab af artister endnu.** "Alle deres artister" modelleres ikke som ejerskab. Alle interne kan se alle artister (jf. F12). Ejerskab kan tilføjes, når det får betydning for tourplaner.
- **Relation er fri tekst** fra filen (fx "Trommeslager", "Lydtekniker"). Den gemmes på tilknytningen, fordi den beskriver personens rolle i netop det setup.
- **Uden for scope.** Show-import fra SystemOne, tourplaner og udsendelser er uden for scope. SystemOne-navnet på setups er forberedt til show-importen.
- **Skala.** Ca. 11 interne brugere og op til ca. 500 freelancere (ClickUp T15).
- **Sprog.** Brugerfladen er på dansk.
