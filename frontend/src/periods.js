// År og sæsoner som datointervaller (006 research §2). Vinter går hen over nytår, så hver periode er ét sammenhængende
// interval, som listerne kan filtrere på med "Fra" og "Til". Et show hører til perioden for sin startdato.
export function periodOptions(today = new Date()) {
  const first = today.getFullYear() - 1;
  return Array.from({ length: 5 }, (_, i) => first + i).flatMap((y) => [
    { label: String(y), from: `${y}-01-01`, to: `${y}-12-31` },
    { label: `Sommer ${y}`, from: `${y}-05-01`, to: `${y}-09-30` },
    { label: `Vinter ${y}/${String(y + 1).slice(2)}`, from: `${y}-10-01`, to: `${y + 1}-04-30` },
  ]);
}

// Datoerne er ISO, så de kan sammenlignes som tekst. En tom grænse er ingen grænse.
export const inRange = (date, from, to) => (!from || date >= from) && (!to || date <= to);
