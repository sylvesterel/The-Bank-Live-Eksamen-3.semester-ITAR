# Quickstart: Overblik, spring runden over, historik og meget data

Forudsætter `make up` og `make migrate`.

1. **Spring over efter afsendelse**: Kør en runde til "Send til agenter" (se 002 quickstart). Lad én agent godkende, og send artisten videre. Ugens runde → "Spring over" → skriv en begrundelse → bekræft. Opgaver: agentens tjek-up for den anden artist er væk. Importér et udtræk (eller vent til mandag): den nye runde har den videresendte artist "Klar til produktion", og den anden artists ændringer er klar til "Send til agenter".
2. **Historik**: Ugens runde → Historik. Den sprungne runde står med begrundelsen. Åbn den: tidslinje, tal for ugen, artister med shows og bemandingssvar.
3. **Svar-matrix**: Bemanding → "Shows og svar". Filtrér på "Kan ikke", på en artist og på en periode. Tallene øverst linker til det filtrerede.
4. **Overblik**: Som produktionsansvarlig viser Overblik en bemandingsblok med tal for dine artister.
5. **Meget data**: Shows viser kommende shows, 50 ad gangen; søg på en venue, skift til "Tidligere". Freelancere: søg på et telefonnummer. "Tilføj freelancer" på et show søger, mens du skriver.

Tests: `make test` (`roundSkip.test.js`, `lists.test.js`, `permissions.test.js`).
