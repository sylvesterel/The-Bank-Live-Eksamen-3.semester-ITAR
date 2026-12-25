# The Back Office

Internt back office for The Bank: login for medarbejdere og freelancere, brugere, artister og setups, import af shows fra SystemOne og ugens runde med gennemgang, rettelser og agenternes tjek-up, og bemanding, hvor freelancerne svarer på deres shows.

## Start

Kræver Docker og `make`.

```bash
make up
```

Findes der ingen `.env`, opretter `make up` den med lokale udviklingsværdier og en tilfældig `LOGIN_CODE_SECRET`. Vil du bruge egne værdier, så kopiér `.env.example` til `.env` og udfyld den før `make up`.

Appen kører på http://localhost:5173, API-dokumentation på http://localhost:8080 og opfangede mails på http://localhost:8025.

## Login

Lokalt logger medarbejdere ind uden Microsoft: vælg "Medarbejder", klik "Log ind med Microsoft", og skriv mailen i vinduet, der åbner.

| Mail | Rolle | Findes |
| --- | --- | --- |
| `admin@thebackoffice.local` | Administrator | efter `make up` |
| `agent@dev.local` | Agent på alle artister | efter `make baseline` |
| `prod@dev.local` | Produktion på alle artister | efter `make baseline` |
| `koordinator@dev.local` | Ansvarlig koordinator | efter `make forsvar` |

Freelancere logger ind med en engangskode på mail. Mailen fanges i Mailpit på http://localhost:8025.

## Testdata

```bash
make baseline
```

`make baseline` tømmer databasen (brugere bevares) og opretter grunddata: artister med setups og freelancere, en agent og en produktionsmedarbejder samt sidste uges runde, kørt igennem fra upload til bemanding, så denne uge starter som en almindelig uge.

Derefter kan du uploade næste uges tourplan, [`testdata/The_Bank_Live_tourplan_v2_TESTDATA.xlsx`](testdata/The_Bank_Live_tourplan_v2_TESTDATA.xlsx), under Shows → Importér shows. Den indeholder nye shows, ændrede tider og honorarer og en planlægningskonflikt, så runden har noget at gennemgå.

## Forsvar: automatisk drift med SystemOne

Viser systemet, som det ville være, hvis SystemOne havde et API og webhooks. SystemOne er her en falsk udgave i `systemone/`.

```bash
make up
make forsvar
```

Kører `make baseline`, sætter det falske SystemOne tilbage til de samme shows og slår automatisk drift til. Åbn http://localhost:4000 (SystemOne) ved siden af http://localhost:5173, helst med hver rolle i sin egen browserprofil.

1. **SystemOne:** ret et show, eller tryk "Simulér ændringer". Ændringerne dukker selv op under Runden i Back Office.
2. **Koordinator:** tryk "Åbn runden nu". Ellers åbner den selv hver 2. uge; vælges "Hver uge" i Indstillinger lige efter `make forsvar`, åbner den inden for et minut. Tryk derefter "Godkend og send til agenter".
3. **Agent:** ret et felt i et tjek-up, og godkend. Artister uden rettelser går selv til produktion.
4. **Administrator:** godkend rettelsen under Opgaver. Den skrives i SystemOne, hvor rækken lyser op, og runden lukker sig selv.

Automatisk drift slås fra i Indstillinger; så er runden manuel som før.
