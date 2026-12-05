import { useEffect } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import useTourplan, { showsAt, useOpenShow } from '../useTourplan.js';
import Button from './Button.jsx';
import CorrectionPanel, { neighbour, splitColumns } from './CorrectionPanel.jsx';
import ErrorText from './ErrorText.jsx';
import { countsText } from './round/ArtistState.jsx';
import TourplanTable, { sortForReview } from './TourplanTable.jsx';

// Én artists ændringer i gennemgangen. nav er artistlisten; den lukkes, mens et show er åbent, så listen og panelet
// får pladsen, og man kun har ét sted at kigge ad gangen.
export default function ReviewShows({ artist, nav, onApproved, onChanged }) {
  const { shows, corrections, error, run, load } = useTourplan(`/api/shows?artistId=${artist.artistId}`);
  const [openId, setOpenId] = useOpenShow();
  const loaded = shows && corrections;
  // Kun ændringer, der venter på koordinatoren; dem, der venter på agenten, er allerede godkendt.
  const pending = loaded ? sortForReview(showsAt(shows, 'coordinator')) : [];
  const open = pending.find((s) => s.id === openId) ?? null;
  // Rettelserne blokerer ikke godkendelsen; de rettes i SystemOne i trin 3, før artisten kan sendes (FR-024).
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
            <h2 className="font-display text-2xl font-semibold tracking-[-.03em] normal-case">{artist.name}</h2>
            <span className="text-muted normal-case">{countsText(artist.counts) || 'Ingen ændringer'}</span>
          </div>
          {pending.length > 0 && (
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
        {!loaded && !error && <p className="text-muted">Henter ændringer …</p>}
        {loaded && pending.length === 0 && (
          <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen ændringer for {artist.name} venter på dig.</p>
        )}
        {pending.length > 0 && (
          <>
            <p className="max-w-prose leading-relaxed text-muted normal-case">
              Tjek hver ændring. Klik på et show for at se alle felter og rette det, der er forkert i SystemOne. ↑/↓ skifter
              show, Esc lukker.
            </p>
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
        docked
        show={open}
        corrections={corrections ?? []}
        onClose={() => setOpenId(null)}
        onMove={(delta) => setOpenId(neighbour(pending, openId, delta))}
        onSaved={() => Promise.all([load(), onChanged()])}
      />
    </section>
  );
}
