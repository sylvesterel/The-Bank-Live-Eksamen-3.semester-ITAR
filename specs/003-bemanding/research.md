# Research: Bemanding

Kun beslutninger, som koden ikke selv viser. Ingen nye dependencies.

## 1. Overdragelsen til produktionen er 002's "send videre"

**Beslutning**: `round_artist`-rækken (002, trin 5) er overdragelsen. Samme transaktion sætter `show.production_at` på artistens shows med ændringer sendt i runden og fjerner en tidligere godkendelse af freelancerne.

**Hvorfor**: BPMN lægger "Send showdata" efter agentens tjek. Ét sted i `rounds.service` kalder både enkelt-afsendelsen og godkendelsen af trin 5, så overdragelsen kan ikke glemmes i den ene af dem.

**Fravalgt**: En egen kø-tabel. Den ville gentage, hvad `show` og `round_artist` allerede ved.

## 2. Status beregnes, kun tidsstempler gemmes

**Beslutning**: Showets status ("Til godkendelse", "Klar til afsendelse", "Sendt") og freelancerens svar ("Ikke sendt", "Afventer svar", "Kan", "Kan ikke", "Ledig (intet svar)") udledes af tre tidsstempler: `show.production_at`, `show.staffing_approved_at` og `show_freelancer.requested_at`, plus `show_answer.answered_at`.

- En freelancer er "Ikke sendt", når `requested_at` er tom eller ældre end `production_at` (showet er sendt til produktionen igen efter en ændring).
- Et svar gælder kun, når `answered_at >= requested_at` (FR-012), så det gamle svar bliver stående som historik uden en ekstra kolonne.
- "Ledig (intet svar)" er et svar, der mangler efter fristen (`dueAfter(requested_at, 3)`). Det beregnes i én ren funktion, `memberState`.

**Hvorfor**: Samme mønster som 002 (research §7): opgaver og status kan ikke glide fra data.

## 3. Svar i egen tabel

**Beslutning**: `show_answer (show_id, freelancer_user_id)` er adskilt fra `show_freelancer`.

**Hvorfor**: Den produktionsansvarlige fjerner ofte en freelancer, der har afvist, og så forsvinder `show_freelancer`-rækken. Afvisningen skal blive stående (FR-014). Begge tabeller kaskaderer ved sletning af freelanceren (GDPR, FR-018).

## 4. Én mail per freelancer per artist

**Beslutning**: "Send mail" er én `UPDATE show_freelancer ... RETURNING` for artistens godkendte shows. Rækkerne grupperes per freelancer i servicen, og hver gruppe er én mail. Mails sendes efter commit (som 002).

**Hvorfor**: Opdateringen er både låsen og listen, så to samtidige afsendelser ikke sender den samme freelancer to gange.

## 5. Afvisningsmail og notifikation

**Beslutning**: Et svar grupperer sine afvisninger per artist og sender én mail per artist til den produktionsansvarlige (fallback `settings.responsibleEmails`, som 002) med freelanceren i `cc` og `replyTo`. `sendMail` får derfor `cc` og `replyTo`. Notifikationen er en afledt opgave per artist over afvisninger med `seen_at IS NULL`. "Set" sætter `seen_at` på de viste afvisninger.

**Hvorfor**: "Mail mellem freelancer og produktionsansvarlig": den produktionsansvarlige kan svare direkte. Notifikationen bruger samme opgavemodel som tjek-up og har dermed en ansvarlig og en frist (constitution I).

## 6. Svar-link med token (ændret i Session 2026-12-06 (4))

**Beslutning**: Hver mail med shows at svare på får et link `/svar/<token>`. Tokenet er 32 tilfældige bytes som base64url; kun SHA-256 gemmes (`answer_link`), og `answer_link_show` binder det til mailens shows. Det udløber ved første registrerede svar og senest efter 7 dage. Ruten er offentlig og rate-limited som login. Et ukendt token giver 404, et brugt eller udløbet 410 med en henvisning til login.

**Hvorfor**: Constitution I (svar via mail og link uden konto) og III (uforudsigeligt, tidsbegrænset og kun egne datoer). SHA-256 uden salt er nok, fordi tokenet har 256 bit tilfældighed, og samme mønster bruges til sessioner.

**Ét link per freelancer (Session (5))**: Et nyt link sætter `replaced_at` på freelancerens ubrugte links og tager alle shows, freelanceren mangler at svare på, med på tværs af artister (et øjebliksbillede i `answer_link_show`). Så er der altid ét link, der svarer på det hele, og et gammelt link kan aldrig svare på noget, et nyere viser anderledes. Levetiden er 7 dage.

**Fravalgt**: Login-link, der starter en session. Det ville give adgang til alle freelancerens shows, ikke kun mailens.

## 7. Opdatering til setuppets freelancere bevarer svar

**Beslutning**: `copyFromSetup` sletter kun de rækker, der ikke er i setuppet med samme relation, og indsætter de manglende. Rækker, der bliver, beholder `requested_at`.

**Hvorfor**: Den produktionsansvarlige ændrer setuppet og opdaterer showene midt i en bemanding. Uden det ville alle blive spurgt igen.

## 8. Fjernelser sendes med næste "Send mail" (analyse C1)

**Beslutning**: En spurgt freelancer, der forlader et show, gemmes i `show_removal`, i samme statement som sletningen (`WITH gone AS (DELETE ... RETURNING ...) INSERT ...`). Næste "Send mail" for artisten sender dem i samme mail som nye shows.

**Hvorfor**: Constitution I kræver både korrekthed (en freelancer må ikke tro, at de spiller et show, de er taget af) og at en medarbejder godkender før udsendelse. Afsendelsen er godkendelsen, så intet sendes, i det øjeblik nogen fjernes. Begge sletteveje (`remove` og `copyFromSetup`) gemmer fjernelsen, så den ikke kan glemmes i den ene.

**Fravalgt**: En databasetrigger. Den ville også køre, når en freelancer slettes (GDPR), og forsøge at gemme en række for en person, der er ved at blive slettet.
