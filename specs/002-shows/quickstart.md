# Quickstart: Shows

Bruges til at kontrollere, at featuren virker fra ende til anden. Endpoints står i
[contracts/README.md](contracts/README.md), og tabellerne i [data-model.md](data-model.md).

## Forudsætninger

- Stakken fra 001 kører: `make up` og `make migrate` (migrationer `003`–`007`).
- Artistudtrækket er importeret, så setups som "Ella August - Band" har freelancere (001, US5).
- Kundens testfil `The_Bank_Live_tourplan_TESTDATA.xlsx` ligger lokalt. Den committes ikke. Repoet har kun syntetiske fixtures.
- To medarbejdere findes: en administrator og en medarbejder "Agent".

## Automatiske tests

```bash
make test     # inkl. matchShows, showImport, showApproval, corrections, showFreelancers, roundSteps, permissions
```

## Scenarier

1. **Import uden dubletter (US1, SC-001, SC-002)**
   - Gå til Shows → "Importér udtræk", og upload testfilen.
   - **Forventet:** Forhåndsvisningen viser 184 nye shows, nye setups for SystemOne-navne, der ikke findes, og 0 ugyldige rækker. Den sidste, tomme række ignoreres. Det tager under 5 s.
   - Tryk "OK". Upload samme fil igen.
   - **Forventet:** 0 ændringer.
   - Ret i en kopi: flyt datoen på ét kommende show, ret tidspunktet på et andet, slet et kommende show og tilføj en række. Upload.
   - **Forventet:** 2 ændrede (med gammel og ny værdi), 1 mangler og 1 nyt. Efter "OK" er der ingen dubletter i Shows.
2. **Muligt match (US1-5)**
   - Ret både dato og venue på ét kommende show i samme by. Upload.
   - **Forventet:** Rækken står som "muligt match" med showet som kandidat, og "OK" er låst, til der er valgt "samme show" eller "nyt show".
3. **Liste, detalje og freelancer (US2)**
   - Shows → filtrér "Ella August".
   - **Forventet:** Kun Band-, Duo- og Solo-shows. Filtrene er artist og "Kun manuelt ændrede freelancere".
   - Åbn "Heden Live".
   - **Forventet:** Setup "Band", showets egne freelancere med relation og honorar.
   - Åbn en freelancer fra Freelancere.
   - **Forventet:** Samme shows.
4. **Koordinatorgodkendelse (US3)**
   - Indstillinger → vælg administratoren som ansvarlig koordinator.
   - Ugens runde (`/runde`) → trin 2.
   - **Forventet:** Per artist kun det, der er ændret (dato, venue og by, "felt: gammel → ny"), grupperet efter type. Panelet åbner ved siden af listen. Godkend én artist ad gangen ("Godkend og næste"), også en artist med rettelser.
5. **Rettelse (US4)**
   - Ret tidspunktet på et show i gennemgangen.
   - **Forventet:** Showet viser det rettede tidspunkt med det samme, og rettelsen står i trin 3 / "Ret i SystemOne". Artisten kan godkendes og sendes til agenten.
   - Upload et udtræk med det gamle tidspunkt.
   - **Forventet:** Det rettede tidspunkt står, og der kommer ingen ændring for feltet.
   - Som koordinatoren: markér rettelsen og tryk OK. Som en anden medarbejder: listen vises uden handlinger, og serveren giver 403.
   - Upload et udtræk med det rettede tidspunkt.
   - **Forventet:** 0 ændringer. Med en tredje værdi: 1 ændring, der afventer koordinatoren.
6. **Agent-tjek-up (US5)**
   - Artister → Ella August → vælg "Agent".
   - Godkend alt, og tryk "Send til agenter".
   - **Forventet:** Mailpit (http://localhost:8025) har én mail til agenten med link. Artister uden agent får ingen mail; koordinatoren har opgaven "Vælg agent: <artist>". Showenes freelancere er låst.
   - Log ind som agenten, ret ét felt, og godkend alt.
   - **Forventet:** Tjek-up-siden viser fremdriften ("1 af N tjek-ups godkendt"), og "Godkendt af dig" kan stadig rettes. Opgaver viser artisten under "Godkendt af mig".
   - **Forventet:** Showet viser den rettede værdi med det samme, rettelsen står i "Ret i SystemOne", og showene er "Godkendt", selvom rettelsen ikke er udført endnu (BPMN parallelt).
   - Upload et udtræk, der stadig har den gamle værdi.
   - **Forventet:** Agentens værdi står, og der kommer ingen ændring for feltet.
   - Som koordinatoren: trin 5 → "Send videre" på den tjekkede artist, før de andre agenter har godkendt.
   - **Forventet:** Artisten står "Sendt videre", og agenten kan ikke længere rette den (409).
7. **Ugens runde (US6)**
   - `make test` dækker åbningen med et simuleret tidspunkt.
   - Manuelt: Overblik viser den aktive runde med seks trin, hvem der godkendte, og frister.
   - Godkend trin for trin på `/runde`. Et trin kan ikke godkendes, før betingelsen er opfyldt, og blockeren vises.
   - "Spring over" findes kun før trin 4.
   - "Historik" på `/runde` viser alle runder. En lukket runde åbner skrivebeskyttet med hvem der godkendte og lukkede.
8. **Freelancere per show (FR-048, FR-054)**
   - Importér artistudtrækket igen med en ny person i "Ella August - Band".
   - **Forventet:** Eksisterende shows er uændrede. Showsiden viser forskellen mod setuppet, og artistsiden viser "N kommende shows har andre freelancere end setuppet".
   - Fjern en freelancer fra ét show, og tilføj en anden.
   - **Forventet:** Showet er markeret "Manuel bemanding". Artistens masseopdatering springer det over, og artistsiden linker til showlisten filtreret på manuelt ændrede shows.
   - "Opdatér til setuppets freelancere" på showet kræver en bekræftelse og fjerner markeringen.
9. **Rettigheder (SC-007)**
   - Log ind som freelancer, og kald `GET /api/shows`.
   - **Forventet:** 403.
   - Som almindelig medarbejder giver `PUT /api/settings` 403.
