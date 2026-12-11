# Data Model: Rettelser efter afklaringsmøde

Ingen migration. Alt nyt afledes af tabeller, der findes.

## Afledte værdier

- **Mærker** (`tags`): afledt af et shows åbne ændringer (`show_change`) eller af det, freelanceren har fået at vide siden sidst (`show_freelancer.changes`; `NULL` er et nyt show). Reglen står i research §3.
- **Periode**: `{ from, to }` for "ÅÅÅÅ" (1.1.–31.12.), "Sommer ÅÅÅÅ" (1.5.–30.9.) og "Vinter ÅÅÅÅ/ÅÅ" (1.10.–30.4.). Et show hører til perioden for sin startdato.
- **Dobbeltbooket** (`alsoOn`): for en freelancer på et show er det de andre artister med et show, hvor freelanceren også er på. Det andet show må ikke være aflyst, datoerne skal overlappe, og freelanceren må hverken have sagt nej til det eller til dette show (et svar, der gælder, jf. `staffingRules.js`).
- **Antal svar** på en sammenfoldet række: freelancerens `state` fra `memberState.js`, talt som Kan, Kan ikke og mangler svar (Afventer svar og Ledig (intet svar)), som i svar-matrixen.

## Genbrugt

- **Manglende show** (`missing_show`, 009): bruges uændret til agentens melding. `created_by` er agenten.
- **Sendes ikke ud** (`show.send_excluded_at`, 010): fravalg af alle viste i importen bruger den eksisterende `excluded` i importens anmodning.
