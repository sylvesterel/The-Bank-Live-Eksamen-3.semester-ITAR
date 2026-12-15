# The Back Office

Internt back office for The Bank: login for medarbejdere og freelancere, brugere, artister og setups, import af shows fra SystemOne og ugens runde med gennemgang, rettelser og agenternes tjek-up, og bemanding, hvor freelancerne svarer på deres shows.

## Start

Kræver Docker og `make`.

```bash
make up
```

Findes der ingen `.env`, opretter `make up` den med lokale udviklingsværdier og en tilfældig `LOGIN_CODE_SECRET`. Log ind som medarbejder med `admin@thebackoffice.local`. Vil du bruge egne værdier, så kopiér `.env.example` til `.env` og udfyld den før `make up`.

Appen kører på http://localhost:5173, API-dokumentation på http://localhost:8080 og opfangede mails på http://localhost:8025.
