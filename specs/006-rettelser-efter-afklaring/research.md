# Research: Rettelser efter afklaringsmøde

Kun beslutninger, som koden ikke selv viser. Ingen nye dependencies.

## 1. Agentens show er et "Manglende show"

**Beslutning**: Agenten for en artist kan melde et manglende show for artisten gennem den eksisterende `POST /missing-shows`. Servicen giver adgang, hvis brugeren er ansvarlig koordinator, administrator eller artistens aktive agent. `GET /missing-shows?artistId=` giver artistens åbne meldinger til artistsiden og tjek-up'en. Feltet "Note" bærer tid og setup.

**Hvorfor**: Meldingen findes allerede og gør præcis det, constitution I kræver: koordinatoren får en opgave, importen lukker den, og en åben melding lader importen opdatere en låst runde. Et rigtigt show i Back Office, før SystemOne har det, ville næste import melde "Mangler i SystemOne" (002 FR-012). Det skulle også undtages i matching, runde og bemanding. Det er mange nye regler for at spare én import.

**Fravalgt**: En rettelse af typen "nyt show", som opretter showet med det samme. Fravalgt af ovenstående grund. Nye kolonner til setup og tid på meldingen er også fravalgt: noten dækker dem, og koordinatoren skriver dem alligevel ind i SystemOne.

## 2. Perioder er datointervaller, defineret i frontend

**Beslutning**: `frontend/src/periods.js` laver valgmulighederne (år, "Sommer ÅÅÅÅ" 1.5.–30.9. og "Vinter ÅÅÅÅ/ÅÅ" 1.10.–30.4.) fra året før i år til tre år frem og oversætter dem til `{ from, to }`. Valget skrives som `fra` og `til` i URL'en. Svar-matrixen og showlisten sender dem til serveren, mens importens forhåndsvisning og bemandingen filtrerer de rækker, de allerede har.

**Hvorfor**: Med vinter hen over nytår er hver periode ét sammenhængende interval. Så er reglen kun ét sted, og serveren skal kun forstå "fra" og "til", som svar-matrixen allerede gør. Vinter hen over nytår er også sådan, sæsonerne bookes: sommerens festivaler og vinterens indendørs turné.

**Fravalgt**: `year` og `season` som serverparametre. Så skulle sæsonens måneder stå både i SQL og i frontend (forhåndsvisningen og bemandingen filtrerer i browseren), og det bryder constitution II.

## 3. Mærkerne afledes ét sted i backend

**Beslutning**: `changeTags(changes)` i `backend/src/shows/changeTags.js` tager ændringer som `{ kind?, field, from, to }` (eller `null` for et nyt show) og giver mærker som `{ key, label }` i fast rækkefølge: `new` "Ny dato", `day` "Ændret dag" (startdato), `timeConfirmed` "Bekræftet tid" (tid fra tom eller uden klokkeslæt til et klokkeslæt), `time` "Ændret tid", `changed` "Ændret" (alle andre felter), `missing` "Mangler" og `returned` "Tilbage". Shows får `tags` i stedet for `badges`, og freelancerens shows får `tags`. Mailens mærke er det første mærke.

**Hvorfor**: Reglen og teksterne bruges både i API'et og i mails, så de hører til i backend. Frontend viser bare `label` og vælger stil efter `key`. Et klokkeslæt genkendes som `H:MM` eller `H.MM`. "TBA", "Afventer" og tom tekst er ikke et klokkeslæt.

**Fravalgt**: Mærker som tekster i frontend. Mails skulle så have deres egen kopi.

## 4. Freelancer på tværs og dobbeltbooking

**Beslutning**: Svar-matrixens `q` matcher også navnet på en aktiv freelancer på showet. Matrixen fremhæver de freelancere, hvis navn indeholder søgningen, og viser dem også, selv om de har svaret "Kan". `selectStaffing` giver hver freelancer `alsoOn`: navnene på de andre artister, hvor freelanceren er på et ikke-aflyst show med overlappende datoer og ikke har sagt nej. Matrixen og bemandingen viser "Dobbeltbooket" med artisterne i `title`.

**Hvorfor**: Søgefeltet findes og står i URL'en, så en freelancers shows på tværs af artister kræver kun én ekstra betingelse. Dobbeltbookingen hører til der, hvor man vælger folk (bemandingen), og der, hvor man søger (matrixen), og `selectStaffing` er fælles for dem. Freelancersiden viser allerede en freelancers shows på tværs af artister (002).

**Fravalgt**: Et eget freelancer-filter med vælger i matrixen. Det giver samme resultat med mere kode.
