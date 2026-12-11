# Quickstart: Rettelser efter afklaringsmøde

Forudsætter `make up`, `make migrate` og `make baseline`.

1. **Foldbare shows**: Åbn Bemanding → en artist med shows i produktion. Hvert show er én række med dato, status og antal Kan, Kan ikke og mangler svar. Fold ét ud og registrér "Kan" for en freelancer: tallet på rækken følger med. "Fold alle ud" åbner dem alle.
2. **Periode og fravalg**: Upload en tourplan med shows i 2028. Vælg "2028" i forhåndsvisningen, og fjern "Med i runden" for alle viste. Efter OK står 2028-showene "Sendes ikke ud" i showlisten. Vælg "Sommer 2027" i showlisten og i svar-matrixen: kun maj–september 2027 vises, og valget står i URL'en.
3. **Mærker**: Ret i testfilen ét shows dato og et andet shows tid fra "TBA" til "20:00", og importér. Gennemgangen viser "Ændret dag" og "Bekræftet tid". Et nyt show viser "Ny dato". Efter afsendelse til freelancerne viser mailen og "Mine shows" de samme mærker.
4. **Agentens melding**: Log ind som agenten for en artist. Meld et manglende show på artistsiden. Det står der og i tjek-up'en som "Ikke i SystemOne endnu" og hos koordinatoren under "Ret i SystemOne". En anden medarbejder får 403.
5. **Freelancer på tværs**: Sæt samme freelancer på to shows samme dag hos to artister. Søg på navnet i svar-matrixen: begge shows vises med freelanceren fremhævet og "Dobbeltbooket".

Tests: `make test` (`changeTags.test.js`, `clarificationMeeting.test.js`).
