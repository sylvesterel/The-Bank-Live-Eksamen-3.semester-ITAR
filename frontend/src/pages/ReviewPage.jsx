import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import TourplanTable from '../components/TourplanTable.jsx';
import useTourplan from '../useTourplan.js';

// Kun ændringer, der venter på koordinatoren; dem, der venter på agenten, er allerede godkendt her.
function pendingByArtist(shows) {
  const pending = shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => c.step === 'coordinator') }))
    .filter((show) => show.changes.length > 0);
  return Object.values(Object.groupBy(pending, (show) => show.artistId));
}

// Altid de viste shows, så en import efter sidens indlæsning aldrig bliver godkendt uset.
const ids = (shows) => shows.map((show) => show.id);

// Svaret har kun id'er; navnene findes allerede i showlisten.
function SentResult({ artists, shows }) {
  const names = Object.fromEntries(shows.map((show) => [show.artistId, show.artistName]));
  return (
    <Section title="Sendt til agenter">
      {artists.length === 0 && <EmptyState>Ingen artister var klar til agenterne.</EmptyState>}
      <ul className="flex flex-col gap-1 normal-case">
        {artists.map((a) => (
          <li key={a.artistId} className="flex flex-wrap items-center gap-2">
            {names[a.artistId] ?? `Artist ${a.artistId}`}
            {a.missingAgent ? (
              <span className="border border-dashed border-ink px-1.5 py-0.5">Mangler agent · sendt til koordinatoren</span>
            ) : (
              <span className="bg-mint px-1.5 py-0.5">Sendt til agent</span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default function ReviewPage() {
  const { shows, corrections, error, run, correct } = useTourplan('/api/shows', false);
  const loaded = shows && corrections;
  const artists = loaded ? pendingByArtist(shows) : [];

  const [sent, setSent] = useState(null);

  const approve = (selection) =>
    run(() => api('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', ...selection } }));

  const send = () =>
    run(() =>
      api('/api/agent-checkups/send', { method: 'POST' }).then(
        (result) => setSent(result.artists),
        (err) => {
          throw err.status === 409
            ? new Error('Der er ikke valgt en ansvarlig koordinator. En administrator vælger den under Indstillinger.')
            : err;
        },
      ),
    );

  return (
    <>
      <Link to="/opgaver" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead title="Godkend ændringer" num="/05" />
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter ændringer …</p>}
      {loaded && artists.length === 0 && <EmptyState>Ingen ændringer venter på godkendelse.</EmptyState>}

      {loaded && (
        <div className="flex flex-wrap gap-3">
          {artists.length > 0 && (
            <Button onClick={() => approve({ showIds: ids(artists.flat()) })}>
              Godkend alle <span aria-hidden="true">→</span>
            </Button>
          )}
          {/* Serveren sender kun artister, der er klar; de andre venter uden at blokere. */}
          <Button variant="ghost" onClick={send}>
            Send til agenter <span aria-hidden="true">→</span>
          </Button>
        </div>
      )}
      {sent && <SentResult artists={sent} shows={shows} />}

      {artists.map((artistShows) => {
        const { artistId, artistName } = artistShows[0];
        return (
          <Section key={artistId} title={artistName}>
            <TourplanTable
              label={`Ændringer for ${artistName}`}
              shows={artistShows}
              corrections={corrections}
              onApprove={(showIds) => approve({ showIds })}
              onCorrect={correct}
            />
            <Button variant="ghost" className="self-start" onClick={() => approve({ artistId, showIds: ids(artistShows) })}>
              Godkend artist <span aria-hidden="true">→</span>
            </Button>
          </Section>
        );
      })}
    </>
  );
}
