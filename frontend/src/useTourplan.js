import { api } from './api.js';
import useList from './useList.js';

// Fælles for koordinatorens overblik og agentens tjek-up: shows, åbne rettelser og rettelse af et felt.
// checkup afgør, om en rettelse er en agentrettelse, som serveren lægger på showet med det samme.
export default function useTourplan(showsPath, checkup) {
  const shows = useList(showsPath);
  const corrections = useList('/api/corrections');

  // En rettelse eller godkendelse kan ændre både showet og rettelserne, så begge hentes igen.
  async function run(request) {
    const ok = await shows.run(request);
    if (ok) await corrections.load();
    return ok;
  }

  const correct = (showId, field, value) =>
    run(() =>
      api(`/api/shows/${showId}/corrections`, { method: 'POST', body: { field, value, checkup } }).catch((err) => {
        throw checkup && err.status === 409 ? new Error('Showet er ikke længere i et åbent tjek-up. Hent siden igen.') : err;
      }),
    );

  return {
    shows: shows.list,
    corrections: corrections.list,
    error: shows.error || corrections.error,
    run,
    correct,
  };
}
