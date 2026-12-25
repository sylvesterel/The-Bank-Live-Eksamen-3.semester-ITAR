import { useState } from 'react';
import { useSearchParams } from 'react-router';
import EmptyState from './EmptyState.jsx';
import Notice from './Notice.jsx';
import ReviewShows from './ReviewShows.jsx';
import ArtistState, { changeCount } from './round/ArtistState.jsx';

// Kun ændringer, der venter på koordinatoren, kræver gennemgang. Åbne rettelser holder ingen artist tilbage: de står
// allerede på showene og rettes i SystemOne ved siden af.
const needsReview = (artist) => artist.state === 'pending';

function ArtistList({ artists, automatic, selected, onSelect }) {
  return (
    <nav aria-label="Artister i runden" className="border-b border-soft lg:border-r lg:border-b-0">
      <h2 className="border-b border-ink px-3 py-2 text-label text-muted">
        Artister ({automatic ? artists.length : `${artists.filter(needsReview).length} af ${artists.length} mangler`})
      </h2>
      <ul>
        {artists.map((artist) => (
          <li key={artist.artistId}>
            <button
              type="button"
              aria-current={artist === selected ? 'true' : undefined}
              onClick={() => onSelect(artist)}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b border-soft px-3 py-2 text-left ${artist === selected ? 'bg-mint' : 'hover:bg-soft'}`}
            >
              <span className="truncate font-medium normal-case">{artist.name}</span>
              {automatic || needsReview(artist) ? (
                <span title="Ændringer til gennemgang">
                  {changeCount(artist.counts)}
                  <span className="sr-only"> ændringer</span>
                </span>
              ) : (
                <ArtistState state={artist.state} />
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Gennemgang per artist (trin 2–3): artistlisten til venstre, én artists ændringer til højre. Valgt artist og åbent
// show står i URL'en. I en automatisk runde godkendes alle artister på én gang i sidehovedet, så her ses og rettes der kun.
export default function ArtistReview({ round, onChanged }) {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState('');
  const artists = round.artists;
  const selected =
    artists.find((a) => String(a.artistId) === params.get('artist')) ?? artists.find(needsReview) ?? artists[0];

  const select = (artist) =>
    setParams((p) => {
      p.set('artist', artist.artistId);
      p.delete('show');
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
    return (
      <EmptyState>
        Ingen artister har ændringer i runden.{!round.automatic && ' Upload et udtræk for at få ændringer at gennemgå.'}
      </EmptyState>
    );
  }

  return (
    <>
      <Notice>{notice}</Notice>
      <ReviewShows
        key={selected.artistId}
        artist={selected}
        automatic={round.automatic}
        nav={<ArtistList artists={artists} automatic={round.automatic} selected={selected} onSelect={select} />}
        onApproved={approved}
        onChanged={onChanged}
      />
    </>
  );
}
