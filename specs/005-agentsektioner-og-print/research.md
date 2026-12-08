# Research: Afsendelse per agent, print af tourplan og overtag tjek-up

Kun beslutninger, som koden ikke selv viser. Ingen nye dependencies.

## 1. Trin 4 godkendes af den sidste sektion

**Beslutning**: Hver afsendelse tjekker, at trin 4 må godkendes (aktivt, ansvarlig koordinator valgt), sender sektionens klare artister og godkender trinnet, hvis ingen artist er klar bagefter. Uden `agentId` sendes alle som før.

**Hvorfor**: Trin 5 handler om agenternes svar og giver kun mening, når alle er sendt. Én sektion, der venter, er synlig i trin 4 med sin knap, så den hænger ikke. Afsendelsen afgør "klar" med ét SQL-fragment (`READY`); runden viser samme regel ud fra sine tal (`ready`). Viser runden alligevel intet klart, mens trinnet er aktivt, sender én knap resten og godkender trinnet, så trin 4 aldrig kan hænge.

**Fravalgt**: At godkende trin 4 ved første sektion. Så kunne runden stå på trin 5 med artister, der aldrig blev sendt.

## 2. Print i browseren, ikke en PDF-generator

**Beslutning**: En side uden menu, `/print/:artistId`, med `@page { size: A4 landscape }` og sidefod i `@page`-marginbokse i sidens egen `<style>`, så reglen kun gælder, mens printet er vist. Siden åbner print-dialogen, når showene er hentet.

**Hvorfor**: Browserens "Gem som PDF" giver en PDF uden ny dependency (constitution: nye dependencies skal begrundes), og siden genbruger `GET /shows` og formateringen fra `format.js`. Marginbokse giver sidetal som "1/3" i PDF'en.

**Fravalgt**: PDF i backend (fx puppeteer eller pdfkit). Tung dependency og en ny kopi af tabellen.

## 3. Overtagelsen står på de sendte ændringer

**Beslutning**: `show_change.checkup_by` sættes på artistens sendte, ikke-godkendte ændringer. `sendReady` nulstiller den, når en ændring sendes. `openCheckups` og `rounds.artists` tager den, der overtog (hvis aktiv), før agenten.

**Hvorfor**: Tjek-up'en er artistens åbne, sendte ændringer (002 FR-025), så overtagelsen hører til dem og forsvinder af sig selv, når de er godkendt. Næste afsendelse går til agenten uden oprydningskode (FR-008). Runden kan stadig vise, hvem der overtog, efter godkendelsen.

**Fravalgt**: En kolonne på artisten. Den skulle ryddes ved godkendelse, ved import (002 FR-014) og ved "spring over", og glemmes det ét sted, går næste tjek-up til den forkerte.
