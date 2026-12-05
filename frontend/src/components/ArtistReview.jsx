import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api.js';
import useTourplan from '../useTourplan.js';
import Button from './Button.jsx';
import CorrectionPanel, { neighbour } from './CorrectionPanel.jsx';
import EmptyState from './EmptyState.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import ArtistState, { changeCount, countsText } from './round/ArtistState.jsx';
import TourplanTable from './TourplanTable.jsx';

const needsReview = (artist) => artist.state === 'pending' || artist.state === 'hasCorrections';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Kun ændringer, der venter på koordinatoren; dem, der venter på agenten, er allerede godkendt.
const pendingShows = (shows) =>
  shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => c.step === 'coordinator') }))
    .filter((show) => show.changes.length > 0);

function ArtistShows({ artist, onApproved, onChanged }) {
  const { shows, corrections, error, run, load } = useTourplan(`/api/shows?artistId=${artist.artistId}`);
  const [openId, setOpenId] = useState(null);
  const loaded = shows && corrections;
  const pending = loaded ? pendingShows(shows) : [];
  const open = pending.find((s) => s.id === openId) ?? null;
  // Kun koordinatorens rettelser blokerer; agentens er allerede på showet (FR-015, FR-024).
  const blocking = corrections?.filter((c) => c.artist?.id === artist.artistId && c.kind === 'coordinator') ?? [];

  // Altid de viste shows, så en import efter sidens indlæsning aldrig bliver godkendt uset.
  async function approve() {
    const body = { stage: 'coordinator', artistId: artist.artistId, showIds: pending.map((s) => s.id) };
    if (await run(() => api('/api/show-changes/approve', { method: 'POST', body }))) onApproved();
  }

  return (
    <div className="flex min-w-0 flex-col gap-5 p-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-semibold tracking-[-.03em] normal-case">{artist.name}</h2>
          <span className="text-muted normal-case">{countsText(artist.counts) || 'Ingen ændringer'}</span>
        </div>
        {pending.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {blocking.length > 0 && (
              <span className="text-muted normal-case">
                {plural(blocking.length, 'åben rettelse', 'åbne rettelser')} hos {artist.name}
              </span>
            )}
            {/* Kun sort, når den kan bruges, så siden aldrig har to sorte knapper (trin 3 har også rettelseslisten). */}
            <Button variant={blocking.length > 0 ? 'ghost' : 'primary'} disabled={blocking.length > 0} onClick={approve}>
              Godkend {artist.name} ({pending.length}) <span aria-hidden="true">→</span>
            </Button>
          </div>
        )}
      </header>
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter shows …</p>}
      {loaded && pending.length === 0 && (
        <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen ændringer for {artist.name} venter på dig.</p>
      )}
      {pending.length > 0 && (
        <TourplanTable
          label={`Ændringer for ${artist.name}`}
          shows={pending}
          corrections={corrections}
          selectedId={openId}
          onSelect={(show) => setOpenId(show.id)}
        />
      )}
      <CorrectionPanel
        show={open}
        corrections={corrections ?? []}
        onClose={() => setOpenId(null)}
        onMove={(delta) => setOpenId(neighbour(pending, openId, delta))}
        onSaved={() => Promise.all([load(), onChanged()])}
      />
    </div>
  );
}

// Gennemgang per artist (trin 2–3): artistlisten til venstre, én artists shows til højre. Valgt artist står i URL'en.
export default function ArtistReview({ round, onChanged }) {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState('');
  const artists = round.artists;
  const selected =
    artists.find((a) => String(a.artistId) === params.get('artist')) ?? artists.find(needsReview) ?? artists[0];

  const select = (artist) =>
    setParams((p) => {
      p.set('artist', artist.artistId);
      return p;
    });

  // "Godkend og næste": videre til næste artist, der stadig skal gennemgås.
  function approved() {
    const i = artists.indexOf(selected);
    const next = [...artists.slice(i + 1), ...artists.slice(0, i)].find(needsReview);
    if (next) select(next);
    setNotice(`${selected.name} er godkendt.${next ? ` Videre til ${next.name}.` : ''}`);
    onChanged();
  }

  if (artists.length === 0) {
    return <EmptyState>Ingen artister har ændringer i runden. Upload et udtræk for at få ændringer at gennemgå.</EmptyState>;
  }

  return (
    <>
      <Notice>{notice}</Notice>
      <section aria-label="Gennemgang per artist" className="grid border border-ink bg-paper lg:grid-cols-[240px_1fr]">
        <nav aria-label="Artister i runden" className="border-b border-soft lg:border-r lg:border-b-0">
          <h2 className="border-b border-ink px-3 py-2 text-label text-muted">Artister ({artists.length})</h2>
          <ul>
            {artists.map((artist) => (
              <li key={artist.artistId}>
                <button
                  type="button"
                  aria-current={artist === selected ? 'true' : undefined}
                  onClick={() => select(artist)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b border-soft px-3 py-2 text-left ${artist === selected ? 'bg-mint' : 'hover:bg-soft'}`}
                >
                  <span className="truncate font-medium normal-case">{artist.name}</span>
                  {artist.state === 'pending' ? <span>{changeCount(artist.counts)}</span> : <ArtistState state={artist.state} />}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <ArtistShows key={selected.artistId} artist={selected} onApproved={approved} onChanged={onChanged} />
      </section>
    </>
  );
}
