import { useSearchParams } from 'react-router';
import useList from './useList.js';

// Fælles for koordinatorens gennemgang og agentens tjek-up: artistens shows og åbne rettelser. Alle perioder, fordi en
// ventende ændring kan ligge på et show, der er afholdt.
// ponytail: højst 200 shows per artist (API'ets største side); et filter på ventende ændringer i GET /shows, hvis en
// artist får flere.
export default function useTourplan(artistId) {
  const shows = useList(`/api/shows?artistId=${artistId}&period=all&limit=200`);
  const corrections = useList('/api/corrections');

  // En rettelse eller godkendelse kan ændre både showet og rettelserne, så begge hentes igen.
  const load = () => Promise.all([shows.load(), corrections.load()]);

  async function run(request) {
    const ok = await shows.run(request);
    if (ok) await corrections.load();
    return ok;
  }

  return {
    shows: shows.list?.items ?? null,
    corrections: corrections.list,
    error: shows.error || corrections.error,
    run,
    load,
  };
}

// Kun ændringerne på ét trin (fx 'coordinator', 'sent', 'checked'); shows uden nogen falder fra.
export const showsAt = (shows, step) =>
  shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => c.step === step) }))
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
