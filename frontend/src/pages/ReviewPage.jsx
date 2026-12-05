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

export default function ReviewPage() {
  const { shows, corrections, error, run, correct } = useTourplan('/api/shows', false);
  const loaded = shows && corrections;
  const artists = loaded ? pendingByArtist(shows) : [];

  const approve = (selection) =>
    run(() => api('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', ...selection } }));

  return (
    <>
      <Link to="/opgaver" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead title="Godkend ændringer" num="/05" />
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter ændringer …</p>}
      {loaded && artists.length === 0 && <EmptyState>Ingen ændringer venter på godkendelse.</EmptyState>}

      {artists.length > 0 && (
        <Button className="self-start" onClick={() => approve({ showIds: ids(artists.flat()) })}>
          Godkend alle <span aria-hidden="true">→</span>
        </Button>
      )}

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
