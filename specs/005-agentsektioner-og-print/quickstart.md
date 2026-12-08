# Quickstart: Afsendelse per agent, print af tourplan og overtag tjek-up

Forudsætter `make up`, `make migrate` og `make baseline`.

1. **Send per agent**: Sæt forskellige agenter på to artister. Importér et udtræk, og kør runden til trin 4. Trinnet viser én sektion per agent. Send den ene: trin 4 er stadig aktivt, og sektionen står som sendt. Send den anden: runden står på trin 5.
2. **Print**: Vælg "Print" ved en artist i trin 4 (eller på tjek-up-siden). En ny fane åbner print-dialogen med tourplanen på tværs, med honorar og "Ny" ved nye shows. Gem som PDF.
3. **Overtag tjek-up**: Log ind som ansvarlig koordinator eller administrator. Vælg "Overtag" ved en sendt artist i trin 4 eller 5. Tjek-up'en åbner; Opgaver viser den som din. Ret et felt og godkend: rettelsen står i "Ret i SystemOne".

Tests: `make test` (`agentSections.test.js`).
