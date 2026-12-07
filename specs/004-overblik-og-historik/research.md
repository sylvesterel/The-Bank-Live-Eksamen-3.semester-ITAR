# Research: Overblik, spring runden over, historik og meget data

Kun beslutninger, som koden ikke selv viser. Ingen nye dependencies.

## 1. "Spring over" genbruger "Ikke løst" (003 FR-023)

**Beslutning**: At springe en runde over lukker den som `skipped` og nulstiller straks de ændringer, agenten ikke har tjekket (første statement i `roundCarryOver.carryOver`). Resten (tjekkede ændringer, videresendte artister, åbne agentrettelser) flyttes af samme `carryOver` ind i den aktive runde: med det samme, hvis der er en, ellers når den næste åbner. `carried_at` markerer, at det er sket.

**Hvorfor**: Flytningen findes og er testet for "Ikke løst". Den kræver en runde at flytte til, og når en sendt runde springes over midt i ugen, er der normalt ingen aktiv runde endnu. At nulstille de ikke-tjekkede med det samme fjerner agentens opgave for en runde, der er sprunget over.

**Fravalgt**: (a) At nulstille alt til "godkendt, ikke sendt". En tjekket ændring kan ikke nulstilles, hvis en nyere import har en ventende ændring af samme felt (unikt indeks på ventende ændringer). (b) At åbne en ny runde med det samme. Ugen ville få to runder, og mandagens runde ville ikke åbne.

## 2. Historikken er et øjebliksbillede ved lukningen

**Beslutning**: Ved hver lukning gemmes `rounds.artists`-rækkerne og agentrettelserne i `review_round.summary`. En lukket runde med øjebliksbillede vises med samme `evaluate` som en åben.

**Hvorfor**: Flytningen til næste runde ændrer `round_id` på ændringer og agentrettelser og flytter `round_artist`-rækker. Uden et billede ville den gamle runde miste sine artister, så snart resterne flyttede. Billedet er historik (hvad der skete), ikke en kopi af en værdi, der stadig ændrer sig, så det strider ikke mod constitution II. Bemandingssvarene hentes derimod live for rundens shows, fordi de er det, man vil vide nu.

**Fravalgt**: En hændelsestabel. Tidslinjen kan udledes af rundens kolonner og artisternes tidsstempler, og en tabel ville gentage dem.

## 3. Sider på serveren med `count(*) OVER ()`

**Beslutning**: Lister, der vokser uden grænse, bruger `LIMIT/OFFSET` og `count(*) OVER ()` i samme query, samlet i én hjælper (`repositories/paging.js`). Frontend har én hook (`usePaged`) og én `Pager`, og filtre og side står i URL'en.

**Hvorfor**: Én query per side, og totalen kommer med. Offset er fint ved titusindvis af rækker; keyset-sider er først nødvendige ved langt mere.

**Fravalgt**: Virtuel rulning (ny dependency) og uendelig rulning (bryder "tilbage" og links til en side).

## 4. Svar-filteret i SQL, frister i JS

**Beslutning**: Matrixens svar-filter bruger `staffingRules.js` i SQL. "Mangler svar" dækker både "Afventer" og "Ledig (intet svar)", fordi fristen kun beregnes i `memberState` (arbejdsdage og dansk tid).

**Hvorfor**: Et filter i JS efter en side ville give sider med færre rækker end `limit` og en forkert total. At gentage fristreglen i SQL ville give to steder at rette den.

## 5. Bemandingen for én artist vises i bidder i browseren

**Beslutning**: `GET /artists/{id}/staffing` henter stadig alle artistens shows til bemanding, men siden viser 20 ad gangen med "Vis flere".

**Hvorfor**: "Godkend alle" og modtagerlisten til "Send mail" skal regne på alle ventende shows, og serveren godkender kun de viste (003 FR-005). En artist har højst et par hundrede kommende shows, så hentningen er lille; det er de mange kort i DOM'en, der gør siden tung.
