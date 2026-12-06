# Quickstart: Bemanding

Forudsætter `make up` og en runde, der er nået til trin 5 (se 002 quickstart).

1. **Produktionsansvarlig**: Artister → artist → Rediger → vælg "Produktionsansvarlig" → Gem.
2. **Overdragelse**: Ugens runde → trin 5 → send en tjekket artist videre, og send den til produktion (trin 7 viser status per artist). Opgaver viser "Bemanding: artist" hos den produktionsansvarlige. Overblik viser, hvor mange artister der er klar til at sende videre og til produktion.
3. **Godkend**: Fortsæt → bemandingssiden. Tilføj eller fjern en freelancer på et show, eller fold "Ret setuppets freelancere" ud og ret setuppet. Godkend ét show, eller "Godkend alle".
4. **Send mail**: Skriv en personlig tekst, og tryk "Send mail". Mailpit (http://localhost:8025) viser én mail per freelancer.
5. **Svar**: Log ind som freelancer med koden fra Mailpit. "Mine shows" viser showene. Filtrér på artisten, vælg shows, og svar "Kan" eller "Kan ikke" med en begrundelse.
6. **Afvisning**: Mailpit viser én mail per artist til den produktionsansvarlige med freelanceren som kopi. Opgaver viser "Afvisninger: artist". Tryk "Set" på bemandingssiden.
7. **Fjernelse**: Fjern en spurgt freelancer fra et show. Showet viser "Fjernet", og næste "Send mail" giver freelanceren en mail med "Du er ikke længere med på".
8. **Skift og afløser**: En afvisning gør showet til "Find afløser". Tryk "Skift" ved freelanceren, vælg en anden, og send mail. Showsiden viser svarene.
9. **Ikke løst**: Lad en runde stå på trin 5 til næste mandag. Historik viser den som "Ikke løst", og den nye runde har resten.
10. **Historik**: Freelancere → freelanceren viser afvisningen med begrundelse.

Tests: `make test` (`backend/test/staffing.test.js`, `backend/test/permissions.test.js`).
