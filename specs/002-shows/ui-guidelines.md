# UI-retningslinjer: oprydning efter 002

Gælder for alle interne sider (FR-038–FR-046, T054–T066). Målet er læsbarhed, hierarki og retning
uden et nyt visuelt sprog. Identiteten er The Bank Live, og den står fast. Kun eksisterende tokens
fra `frontend/src/index.css` (`@theme`) må bruges. Ingen nye dependencies.

## 1. Identitet, der skal bevares

| Element | Token / komponent | Bruges til |
|---|---|---|
| Sort sidebar med logo | `bg-ink`, `text-paper`, `Logo`, `Layout` | Fast ramme. Sticky på desktop. Logoet står altid på mørkt. |
| Menupunkter med `/01`-nummer | `Layout` | Nummeret er rækkefølgen i menuen og gentages som `num` i `PageHead`. Udled det af menuen, ikke hårdkodet. Menuen er grupperet i Arbejde (Overblik, Opgaver med tæller over egne opgaver, Ugens runde), Data (Shows, Artister, Freelancere) og Administration (kun admins, sidst, så numrene er ens for alle). |
| Mint | `mint` (#c7fdc1, samme som logoet) | Betyder *valgt, godt eller nu*: aktivt menupunkt, valgt artist/række, godkendt trin, mærket "Ny", hover på knapper, kvittering. |
| Alert | `alert` | Kun det, der kræver handling nu: overskreden frist, fejl, "Kræver dig". Altid som baggrund med `text-ink`, aldrig som rød tekst. |
| Inter Tight | `font-display`, semibold, `tracking-[-.03em]`, `normal-case` | Sidetitler, sektionstitler og store tal. Personligheden ligger her. |
| DM Mono | `font-mono` (body) | Alt andet: labels, data, knapper, tabeller. `tabular-nums` er slået til i body. |
| Versaler i mono | body er `uppercase tracking-wide` | Korte labels, knapper, menu, faner og mærker (se §3). |
| Varme flader | `canvas` (side), `paper` (blokke), `soft` (linjer og hover) | Blokke står som papir på canvas. Ingen hvid (#fff) og ingen grå. |
| Skarpe kanter og hårde linjer | `border-ink` (1 px) | Ingen afrundinger. Linjen under tabeloverskrifter er `border-ink`, mellem rækker `border-soft`. |
| Pileknapper | `Button` med `<span aria-hidden="true">→</span>` | Pilen betyder "fører videre". Primær = sort, hover mint. |
| Form + tekst i status | `Status`, `Badges` (■ ○, fyldt, kant, stiplet) | Status kan læses uden farvesyn. |
| Underline-felter | `Field` (`border-b border-ink`) | Formularer uden kasser. |

## 2. Hvad der skaber rodet

- **Alt er lige vigtigt.** 05-godkend og 11-tjekup: 184 shows og 368 knapper på én side, to bordede
  knapper per række ("Godkend show", "Ret felter"). Øjet har intet sted at starte.
- **Inline-redigering sprænger rækker.** 13-ret-felter: én række bliver 170 px høj med underliggende
  inputs i hver celle, og kolonnerne skubbes ud af billedet.
- **Lav tæthed.** 03-shows: ca. 85 px per show, kun 8 synlige. Venue i `font-display` 18 px med
  understregning bryder over to linjer, "Ella August" brydes i to, og der er tomme kolonner (Tid).
- **Display-skrift i tabelceller.** 03-shows, 06-show (freelancere), 07-artist: navne i Inter Tight
  konkurrerer med sidetitlen og gør hver række til en overskrift.
- **Kasser i kasser.** 01b-import: tællere i et bordet gitter inde i en bordet `Section`. Hver side er
  2–4 sorte rammer under hinanden (06-show har fire), så rammen mister betydning.
- **Gentagelse.** 04/12-opgaver: samme opgaver i "Mine" og "Alle". 07-artist: "Fjern fra setup" og en
  hel tilføjelsesformular gentaget per setup.
- **Overskrifter uden indhold.** 03-shows: "Alle shows" over den eneste liste. 11-tjekup: "Tjek-up: Ella
  August" og straks igen "Ella August".
- **Sidetitler æder skærmen på arbejdssider.** 05/10/11: titlen fylder ca. 180 px, før arbejdet starter.
- **Versaler på lang tekst.** 00-overblik og 06-show (tom tilstand): hele sætninger i mono-versaler er
  svære at læse. 01b-import: preview som lange "·"-kæder i stedet for en tabel.
- **Ingen retning.** Primærhandlinger står forskellige steder (over sektionen, under tabellen, i
  rækken), og en deaktiveret knap (10-ret) siger ikke, hvad der mangler. Overblik er tomt.

## 3. Regler for hierarki og tæthed

**Typografisk skala** (kun disse):

| Element | Stil |
|---|---|
| Sidetitel, alle sider | `PageHead`: `font-display text-title font-semibold tracking-display` (`--text-title` = `clamp(40px,5vw,72px)`). Én størrelse, så siderne kan sammenlignes. |
| Sektionstitel (`Section`) | `font-display text-2xl` (ned fra `text-3xl`) |
| Gruppetitel inde i en sektion | label-stil (nedenfor) med `border-b border-ink pb-2`. Aldrig display. |
| Label: tabeloverskrift, feltlabel, tæller-label, brødkrumme | mono 11 px, `text-muted`, versaler |
| Tabelkrop og data | mono 13 px, `normal-case`. Primær kolonne (venue, navn) `font-medium`. |
| Store tal (tællere, KPI) | `font-display text-5xl`, label over i label-stil |
| Hjælpetekst, tomme tilstande, fejl, kvitteringer | mono 13 px, `normal-case`, `max-w-prose`, `leading-relaxed` |

- **Display** bruges kun til sidetitel, sektionstitel og store tal. Aldrig i tabelceller, mærker eller knapper.
- **Der er ingen brødtekst-sans.** Mono er brødteksten. Læsbarheden kommer fra `normal-case`, ikke en tredje skrift.
- **Versaler** kun ved korte labels (højst ca. 4 ord), knapper, menu, faner og mærker. Sætninger og alt,
  brugeren eller SystemOne har skrevet (navne, venue, noter, mail), er `normal-case`.
- **Én kasseniveau.** `Section` (`border border-ink bg-paper`) er den eneste ramme. Inde i den bruges
  linjer (`border-soft`, eller `border-ink` til gruppeskel), aldrig en ny ramme. Tællere deles med
  `border-l border-ink` som i mockuppen. Sidepanelet er sit eget niveau.
- **Afstande** fra Tailwinds skala, kun: `gap-2`/`3` (i en gruppe), `gap-5` (mellem grupper i en
  sektion), `p-7` (sektion), `gap-9` (mellem sektioner på siden, som `main`).
- **Rækkehøjde.** `td` får `py-2` (ca. 37 px) og `whitespace-nowrap`. Lange celler (venue, noter)
  får `truncate max-w-*` og `title` med fuld tekst. Mål: mindst 15 shows synlige på 1440×900 (SC-009).
- **Datoer i lister:** "Lør 22.08". Året står i månedsgruppen. Honorar højrestillet.
- **Mint vs. alert.** Mint er status og valg, aldrig en advarsel. Alert er handling *nu*: overskreden
  frist, fejl, "Kræver dig". Statusmærker (afventer, godkendt, sendt, tjekket, sendt videre, Ny,
  Ændret, Mangler) er aldrig alert.
- **Ændrede felter** vises som `Tid 20.00 → 21.00`: gammel værdi `text-muted line-through`, ny
  `font-medium`. Ingen mint-markering af ændringer (mint betyder "godt").
- **Mærker** (`Badges`, `Status`): `px-1.5 py-0.5`, label-stil, form + tekst. Højst to per række. `Status` viser kun et mærke for "○ Deaktiveret"; "Aktiv" er det normale og står som dæmpet tekst uden mint. Nye
  statusser følger samme system: fyldt mint = godt/ny, ink-kant = kræver gennemsyn, stiplet = mangler/venter.
- **Knapper.** Højst én sort `primary` synlig ad gangen. Alt andet er `ghost` eller et tekstlink.
  `→` = fører videre, `+` = tilføjer, intet tegn = bliver på siden (Annullér, Afvis). Ingen knapper i
  tabelrækker; handlingen ligger i sidehovedet, sektionshovedet eller panelet.
- **Deaktiveret handling** står med en kort `text-muted`-linje ved siden af: "1 åben rettelse hos Ella August".
- **Nummerering** (`/01`, `01`) kun ved ægte rækkefølger: menuen og rundens seks trin. Sektioner nummereres ikke.

## 4. Mønstre per sidetype

Fælles: brødkrumme over titlen på undersider (`← Opgaver / Ugens runde`, label-stil). Primær handling
øverst til højre i `PageHead`, på linje med titlen; `num` står til højre for den. Kvittering (`Notice`,
`aria-live`) som `bg-mint px-2 py-1` lige under sidehovedet, samme form som `ErrorText`. Tom tilstand:
`EmptyState` i `normal-case`, én sætning der siger hvad man gør, og evt. et link med `→`. Indlæsning:
én `text-muted`-linje "Henter …" i indholdets plads; tabeloverskrifter står allerede.

**Listeside** (Shows, Artister, Freelancere, Medarbejdere)
```
Shows                                    [Importér udtræk →]   /04
ARTIST [Alle artister ▾]
DATO  TID   ARTIST · SETUP   VENUE        BY      STATUS      ← sticky, bg-paper
DECEMBER 2026 — 14 SHOWS                                     ← gruppelinje, border-t ink
Lør 05.12  20.00  Ella August · Band  Store Vega  København  Bekræftet [Ny]
```
Ingen `Section` om en enkelt liste: tabellen står på en `bg-paper`-flade med `border border-ink`.
Hele rækken er klikbar (`onClick` på `tr`, `cursor-pointer`, `hover:bg-soft`) med et ægte `<Link>` i
første celle til tastatur og skærmlæser. Filter i URL'en. Obs: `Table` har `overflow-x-auto`, som
ødelægger `position: sticky` mod viewporten. Brug `lg:overflow-visible`.

**Detaljeside** (Show, Artist, Freelancer): titel = navnet. Under titlen én topline (`PageHead meta`) i mono 15 px
(`text-lead normal-case`) med nøgledata og mærker. Derefter én `Section` med felter i grupper
(`dl` i 2–4 kolonner, gruppetitler i label-stil). Sektioner, der kun har indhold nogle gange
(ændringer, rettelser), vises kun når de har indhold. Handling i sidehovedet er `ghost` ("Ret show →",
"Rediger →").

**Arbejdsside** (Ugens runde, Tjek-up, Ret i SystemOne, Import): samme titel som andre sider. Liste til venstre, én detalje til højre.
```
← Opgaver
Ugens runde  uge 49                        [Spring over]  [Godkend trin →]
[01 Upload ■][02 Gennemgå ▶][03 Ret][04 Send][05 Tjek-up][06 Agentrettelser]
┌ ARTISTER (10) ────┬ Ella August   12 nye · 3 ændrede · 1 mangler   [Godkend Ella August (16) →]
│ ■ Saveus  godkendt│ DATO  TID  VENUE  BY  SETUP  STATUS
│▌Ella August  15   │ Lør 22.08  12.30  Heden Live …                      ← valgt række bg-mint
│ Benjamin Hav   4  │
└───────────────────┴──────────────────────────────────────────────
```
Én `Section`, delt med `grid-cols-[240px_1fr]` og `border-r border-soft`. Artistlisten er som
menuen: rækker med `border-b border-soft`, valgt = `bg-mint`, tæller højrestillet, status som mærke.
Godkend-knappen for artisten er den sorte primære. "Godkend trin" er `ghost` og deaktiveret med
forklaring, indtil betingelsen er opfyldt, og bliver først da sort. Valgt artist i `?artist=`.

**Sidepanel** (`CorrectionPanel`): I gennemgang og tjek-up ligger panelet som kolonne i et split view
(liste | panel), sticky og uden at dække listen; artistlisten foldes væk, mens et show er åbent. På
showsiden er det et ikke-modalt `<dialog>` i højre side. `bg-paper border-l border-ink`, ingen skygge.
```
Lør 22.08.2026 · Heden Live          [↑] [↓]  [Luk]
Ændret i SystemOne: Tid · 1 åben rettelse: Venue
HVORNÅR OG HVOR
Tid         20.00 → 21.00
Venue       SystemOne: Heden Live → Rettet: Heden Live Festival
```
Felterne er grupperet som showsiden. Hele rækken er knappen "Ret <felt>", der åbner et `Field` med
"Gem →" (kun aktiv ved en ændret værdi) og "Annullér". En rettelse står på showet, så snart den er
gemt. ↑/↓ skifter show (også fra tastaturet, når fokus ikke er i et felt), Esc lukker, og fokus vender
tilbage til rækken. Rækken i listen er markeret `bg-mint`.

**Redigeringsside** (`/artister/:id/rediger`, `/freelancere/:id/rediger`): brødkrumme, titel
"Rediger Ella August", felter i én kolonne (`max-w-xl`). "Annullér" (ghost) og "Gem →" (primær) står
øverst til højre i sidehovedet; Enter i et felt gemmer. Efter gem: tilbage til detaljesiden med kvittering.

**Pipeline** (`RoundPipeline`): seks lige brede felter på én linje, `grid-cols-6`, adskilt af
`border-l border-ink`. Hvert felt: `01` i label-stil, trinnavn i mono `font-medium`, og en linje under.
- *Afsluttet:* `bg-mint`, ■, "Godkendt af Admin, man 07.12 09.14".
- *Aktiv:* `bg-ink text-paper`, ▶, frist. Blockers står ikke i feltet, men ét sted: ved trinnets godkendelsesknap, højst 2 dæmpede linjer med én samlet sætning per årsag (fx "10 artister mangler gennemgang").
- *Låst:* `border-dashed border-muted text-muted`, ○.
- *Overskredet frist:* kun fristen får `bg-alert text-ink`.

Mini-variant (Opgaver): seks firkanter på 8 px i samme tre tilstande + "Trin 3 af 6: Ret i SystemOne".

**Opgaveliste**: `Tabs` "Mine" / "Alle" (i URL'en). Én tabel: opgave (`font-medium`) med
mini-pipeline eller tæller i linjen under, ansvarlig, frist, "Fortsæt →" (`ghost sm`) yderst til
højre. Det er den eneste tilladte knap i en tabelrække, fordi rækken *er* en opgave.

**Overblik (dashboard)**: stor titel. Blokke som i mockuppen: `Section` med `grid-cols-[200px_1fr]`,
titel til venstre (`border-r border-soft`), indhold til højre.
1. *Kræver dig*: liste med en 10 px firkant per punkt, tekst og "Fortsæt →". Firkanten er `bg-alert` kun ved overskredet frist, ellers `bg-ink`. Det eneste sted på siden med alert.
2. *Ugens runde*: `RoundPipeline` med hvem og hvornår.
3. *Artister i runden*: tabel med artist, agent, status, frist.

Uden åben runde: seneste rundes udfald som én linje + "Historik →". Ingen pipeline, da alle trin er godkendt.

## 5. Konkrete anbefalinger per side

**Shows** (`/shows`)
- Fjern `Section` og "Alle shows"; filter og "Importér udtræk →" (primær) i sidehovedet.
- `ShowTable`: kolonner DATO, TID, ARTIST · SETUP, VENUE, BY, STATUS; venue `font-medium` mono, ingen understregning.
- Månedsgrupper med antal; sticky `th` med `bg-paper`.
- `py-2`, `whitespace-nowrap`, `truncate` på venue → ≥15 rækker på 1440×900.

**Show** (`/shows/:id`)
- Topline "Lørdag 22.08.2026 · 12.30 · Heden Live, Herning" + mærker under titlen.
- Én `Section` "Showdata" med fire grupper (Hvornår og hvor, Optræden, Økonomi, SystemOne) i fire kolonner.
- Freelancere som kompakt tabel uden display-skrift: navn, relation, mail, telefon.
- Ændringer og Rettelser kun når der er nogen. "Ret show →" i sidehovedet åbner panelet.

**Importér shows** (`/shows/import`)
- Upload som én linje: filfelt + "Forhåndsvis →".
- Tællere uden indre rammer, kun dem ≠ 0, `border-l border-ink` imellem.
- Ændringer per artist i `<details>`, sammenfoldet; muligt match er altid foldet ud (kræver valg).
- Rækker i preview som tabel, ikke "·"-kæder. "Godkend import →" i sidehovedet; derefter til `/runde`.

**Opgaver** (`/opgaver`)
- Én liste med faner Mine/Alle; hver opgave én gang.
- Rundeopgaven: mini-pipeline i stedet for fire checkbokse; "Spring over" flyttes til `/runde`.
- "Fortsæt →" per opgave; overskreden frist som alert-mærke, ellers almindelig tekst.

**Godkend / Ugens runde** (`/runde`)
- Pipeline øverst, aktivt trins arbejdsflade nedenunder.
- Trin 2–3: artistliste + én artists tourplan; ingen knapper per række (≤50 knapper, SC-008).
- "Godkend <artist> (n) →" som eneste sorte knap; "Godkend og næste" går til næste artist.
- Låste handlinger viser hvad der mangler; "Spring over" er ghost med bekræftelse, kun før trin 4.

**Ret i SystemOne** (`/opgaver/ret`, trin 3 og 6)
- Kolonner: ☐, SHOW (dato + venue på én linje), FELT, SYSTEMONE, RET TIL (`font-medium`), RETTET AF.
- "Agentrettelse, står allerede på showet" som mærke, ikke som lang muted tekst.
- "Afvis" som tekstlink med bekræftelse, ikke bordet knap.
- "Rettet i SystemOne (n) →" i sidehovedet; "Vælg alle" som checkbox i tabeloverskriften.

**Tjek-up** (`/opgaver/tjek-up/:artistId`)
- Titel "Tjek-up: Ella August"; fjern den gentagne sektionstitel.
- Én instruktionslinje `normal-case max-w-prose`.
- Samme tabel og panel som gennemgangen; "Godkend tjek-up (n) →" i sidehovedet.

**Artist** (`/artister/:id`)
- Agent flyttes til toplinjen ("Agent: Ingen agent · Rediger →") med redigeringsside.
- Navne i tabeller i mono `font-medium`, ikke display.
- "Fjern fra setup" som tekstlink; relationsfeltet `border-soft`, `border-ink` ved fokus.
- "Tilføj person +" som ghost-knap, der folder formularen ud (`<details>`), i stedet for en altid åben række per setup.

**Freelancer** (`/freelancere/:id`)
- Kontakt og setups i toplinjen; "Rediger →" (ghost) til redigeringssiden.
- Shows med samme kompakte `ShowTable` som `/shows`.
- Fjern inline-redigeringen fra listen (T065).

**Overblik** (`/`)
- Erstat placeholder med Kræver dig, Ugens runde (pipeline) og Artister i runden.
- Blokke med titel til venstre, indhold til højre (mockuppens `block`-mønster).
- Alert kun i Kræver dig og på overskredne frister.

**Indstillinger** (`/indstillinger`)
- Samme blokmønster som Overblik: titel til venstre, forklaring (`normal-case`, `max-w-prose`) og felt til højre.
- Kvittering efter gem.

## 6. Do / Don't

**Do**
- Behold den sorte sidebar, logoet, mint som aktiv-markering og `/0n`-numrene.
- Brug samme titelstørrelse på alle sider (`PageHead`); ingen sider har en mindre eller større variant.
- Behold pilen på primærknapper og knapper, der fører videre.
- Brug `normal-case` til sætninger og brugerdata; versaler kun til korte labels.
- Lad én ting pr. side være stærk (titel eller pipeline). Resten er stille mono.
- Brug native elementer: `<dialog>`, `<details>`, `position: sticky`.

**Don't**
- Ingen nye farver, ingen hex-værdier i komponenter, ingen grå eller hvid udenfor tokens.
- Ingen afrundede hjørner, skygger, gradienter eller blur.
- Ingen ikonbiblioteker; brug tekstglyffer (→ ← ↑ ↓ + ■ ○ ▶).
- Ingen modaler (`showModal()`) eller popups til redigering.
- Ingen kasser i kasser, ingen knapper per tabelrække (undtagen "Fortsæt" i Opgaver).
- Ingen alert som pynt eller til statusser, der bare venter.
- Ingen display-skrift i tabelceller.
- Ingen nye skrifttyper og ingen eksterne fontkilder (fonte via `@fontsource`).

## Tokens

Ingen nye farvetokens; `soft` dækker linjer og hover, `mint` dækker valgt. Ét typografitoken foreslås,
fordi `text-[11px]` står 28 steder, og constitution kræver typografi i temaet:

```css
--text-label: 11px; /* labels, tabeloverskrifter, mærker → klassen text-label */
```

Tilføjes kun i `@theme` i `index.css`, og `text-[11px]` erstattes i de filer, der alligevel røres.
