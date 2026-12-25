import { useEffect } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import { useCanResolve } from '../useMode.js';
import useTourplan, { showsAt, useOpenShow } from '../useTourplan.js';
import Button from './Button.jsx';
import CorrectionPanel, { neighbour, splitColumns } from './CorrectionPanel.jsx';
import ErrorText from './ErrorText.jsx';
import { countsText } from './round/ArtistState.jsx';
import TourplanTable, { sortForReview } from './TourplanTable.jsx';

// Én artists ændringer i gennemgangen. nav er artistlisten; den lukkes, mens et show er åbent, så listen og panelet
// får pladsen, og man kun har ét sted at kigge ad gangen.
// automatic: hele runden godkendes i sidehovedet, og en rettelse her går direkte i SystemOne.
export default function ReviewShows({ artist, automatic = false, nav, onApproved, onChanged }) {
  const { shows, corrections, error, run, load } = useTourplan(artist.artistId, { poll: automatic });
  const { isCoordinator } = useCanResolve();
  const [openId, setOpenId] = useOpenShow();
  const loaded = shows && corrections;
  // Kun ændringer, der venter på koordinatoren; dem, der venter på agenten, er allerede godkendt. Et show taget ud af
  // runden gennemgås ikke. Den automatiske rundes ene godkendelse sender også det, en tidligere runde nåede at godkende.
  const steps = automatic ? ['coordinator', 'ready'] : ['coordinator'];
  const pending = loaded ? sortForReview(showsAt(shows.filter((s) => !s.sendExcludedAt), ...steps)) : [];
  const open = pending.find((s) => s.id === openId) ?? null;
  // Rettelserne står allerede på showene og blokerer intet; de rettes i SystemOne i trin 3.
  const waiting = corrections?.filter((c) => c.artist?.id === artist.artistId && c.kind === 'coordinator') ?? [];

  // Et show i URL'en, der ikke (længere) er i listen, lukkes, så panelet aldrig står tomt.
  useEffect(() => {
    if (loaded && openId && !open) setOpenId(null);
  });

  // Altid de viste shows, så en import efter sidens indlæsning aldrig bliver godkendt uset.
  async function approve() {
    const body = { stage: 'coordinator', artistId: artist.artistId, showIds: pending.map((s) => s.id) };
    if (await run(() => api('/api/show-changes/approve', { method: 'POST', body }))) onApproved();
  }

  return (
    <section aria-label="Gennemgang per artist" className={`grid border border-ink bg-paper ${open ? splitColumns : 'lg:grid-cols-[240px_minmax(0,1fr)]'}`}>
      {!open && nav}
      <div className="flex min-w-0 flex-col gap-5 p-7">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl font-semibold tracking-display normal-case">{artist.name}</h2>
            <span className="text-muted normal-case">{countsText(artist.counts) || 'Ingen ændringer'}</span>
          </div>
          {!automatic && pending.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              {waiting.length > 0 && (
                <span className="text-muted normal-case">{plural(waiting.length, 'rettelse', 'rettelser')} rettes i SystemOne i trin 3</span>
              )}
              <Button onClick={approve}>
                Godkend {artist.name} ({pending.length}) <span aria-hidden="true">→</span>
              </Button>
            </div>
          )}
        </header>
        <ErrorText>{error}</ErrorText>
        {!loaded && !error && <p className="text-muted normal-case">Henter ændringer …</p>}
        {loaded && pending.length === 0 && (
          <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen ændringer for {artist.name} venter på {automatic ? 'godkendelse' : 'dig'}.</p>
        )}
        {pending.length > 0 && (
          <>
            <TourplanTable
              label={`Ændringer for ${artist.name}`}
              shows={pending}
              corrections={corrections}
              selectedId={openId}
              onSelect={(show) => setOpenId(show.id)}
            />
          </>
        )}
      </div>
      <CorrectionPanel
        show={open}
        corrections={corrections ?? []}
        direct={automatic}
        readOnly={automatic && !isCoordinator}
        onClose={() => setOpenId(null)}
        onMove={(delta) => setOpenId(neighbour(pending, openId, delta))}
        onSaved={() => Promise.all([load(), onChanged()])}
      />
    </section>
  );
}
