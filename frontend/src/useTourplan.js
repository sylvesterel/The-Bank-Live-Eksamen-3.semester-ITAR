import { useSearchParams } from 'react-router';
import useList from './useList.js';

// Fælles for koordinatorens gennemgang og agentens tjek-up: artistens shows med åbne ændringer og de åbne rettelser.
// Alle perioder, fordi en ventende ændring kan ligge på et show, der er afholdt; kun shows med ændringer, fordi det er
// alt, de to flader læser, så en artist med mange års shows ikke rammer sidens grænse.
// ponytail: højst 200 shows med åbne ændringer per artist (API'ets største side); hent flere sider, hvis én uges
// udtræk nogensinde ændrer flere. Indtil da siges det tydeligt, så ingen tror, at listen er hele sandheden.
export default function useTourplan(artistId, { poll = false } = {}) {
  const shows = useList(`/api/shows?artistId=${artistId}&period=all&pending=true&limit=200`, { poll });
  const corrections = useList('/api/corrections', { poll });

  // En rettelse eller godkendelse kan ændre både showet og rettelserne, så begge hentes igen.
  const load = () => Promise.all([shows.load(), corrections.load()]);

  async function run(request) {
    const ok = await shows.run(request);
    if (ok) await corrections.load();
    return ok;
  }

  const cut = shows.list && shows.list.total > shows.list.items.length;
  return {
    shows: shows.list?.items ?? null,
    corrections: corrections.list,
    error:
      shows.error ||
      corrections.error ||
      (cut && `Kun de første ${shows.list.items.length} af ${shows.list.total} shows med ændringer er hentet; resten står ikke her.`),
    run,
    load,
  };
}

// Kun ændringerne på de givne trin (fx 'coordinator', 'sent', 'checked'); shows uden nogen falder fra.
export const showsAt = (shows, ...steps) =>
  shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => steps.includes(c.step)) }))
    .filter((show) => show.changes.length > 0);

// Det åbne show står i URL'en (?show=), så en genindlæsning eller et delt link åbner samme show. replace, så
// tilbage-knappen forlader siden i stedet for at gå gennem hvert show, man har kigget på.
export function useOpenShow() {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get('show')) || null;
  const setId = (next) =>
    setParams(
      (p) => {
        if (next) p.set('show', next);
        else p.delete('show');
        return p;
      },
      { replace: true },
    );
  return [id, setId];
}
