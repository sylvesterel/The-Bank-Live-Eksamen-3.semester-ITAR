import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import TourplanTable from '../components/TourplanTable.jsx';
import useTourplan from '../useTourplan.js';

// Kun ændringer, der er sendt til agenten; nye ændringer fra en senere import venter på koordinatoren.
const sentShows = (shows) =>
  shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => c.step === 'sent') }))
    .filter((show) => show.changes.length > 0);

export default function CheckupPage() {
  const { artistId } = useParams();
  const { shows, corrections, error, run, correct } = useTourplan(`/api/shows?artistId=${artistId}`, true);
  const loaded = shows && corrections;
  const pending = loaded ? sentShows(shows) : [];
  const artistName = shows?.[0]?.artistName ?? 'Artist';

  // Altid de viste shows, så en ændring sendt efter sidens indlæsning aldrig bliver godkendt uset.
  const approve = (showIds) =>
    run(() =>
      api('/api/show-changes/approve', { method: 'POST', body: { stage: 'agent', artistId: Number(artistId), showIds } }),
    );

  return (
    <>
      <Link to="/opgaver" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead title={`Tjek-up: ${artistName}`} num="/05" />
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter shows …</p>}
      {loaded && pending.length === 0 && <EmptyState>Ingen shows venter på tjek-up for {artistName}.</EmptyState>}

      {pending.length > 0 && (
        <Section title={artistName}>
          <p className="text-muted normal-case">
            Godkend showene, eller ret et felt. Din rettelse står på showet med det samme og går til koordinatoren, der
            retter SystemOne.
          </p>
          <TourplanTable
            label={`Tjek-up for ${artistName}`}
            shows={pending}
            corrections={corrections}
            onApprove={approve}
            onCorrect={correct}
          />
          <Button className="self-start" onClick={() => approve(pending.map((show) => show.id))}>
            Godkend alle <span aria-hidden="true">→</span>
          </Button>
        </Section>
      )}
    </>
  );
}
