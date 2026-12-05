import useList from './useList.js';

// Fælles for koordinatorens gennemgang og agentens tjek-up: shows og åbne rettelser.
export default function useTourplan(showsPath) {
  const shows = useList(showsPath);
  const corrections = useList('/api/corrections');

  // En rettelse eller godkendelse kan ændre både showet og rettelserne, så begge hentes igen.
  const load = () => Promise.all([shows.load(), corrections.load()]);

  async function run(request) {
    const ok = await shows.run(request);
    if (ok) await corrections.load();
    return ok;
  }

  return {
    shows: shows.list,
    corrections: corrections.list,
    error: shows.error || corrections.error,
    run,
    load,
  };
}
