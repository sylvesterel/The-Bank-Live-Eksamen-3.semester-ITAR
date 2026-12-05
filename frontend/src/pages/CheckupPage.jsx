import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import CorrectionPanel, { neighbour } from '../components/CorrectionPanel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import TourplanTable from '../components/TourplanTable.jsx';
import useTourplan from '../useTourplan.js';

// Kun ændringer, der er sendt til agenten; nye ændringer fra en senere import venter på koordinatoren.
const sentShows = (shows) =>
  shows
    .map((show) => ({ ...show, changes: show.changes.filter((c) => c.step === 'sent') }))
    .filter((show) => show.changes.length > 0);

export default function CheckupPage() {
  const { artistId } = useParams();
  const { shows, corrections, error, run, load } = useTourplan(`/api/shows?artistId=${artistId}`);
  const [openId, setOpenId] = useState(null);
  const loaded = shows && corrections;
  const pending = loaded ? sentShows(shows) : [];
  const open = pending.find((s) => s.id === openId) ?? null;
  const artistName = shows?.[0]?.artistName ?? 'Artist';

  // Altid de viste shows, så en ændring sendt efter sidens indlæsning aldrig bliver godkendt uset.
  const approve = () =>
    run(() =>
      api('/api/show-changes/approve', {
        method: 'POST',
        body: { stage: 'agent', artistId: Number(artistId), showIds: pending.map((s) => s.id) },
      }),
    );

  return (
    <>
      <Link to="/opgaver" className="self-start text-label text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead
        title={`Tjek-up: ${artistName}`}
        compact
        action={
          pending.length > 0 && (
            <Button onClick={approve}>
              Godkend tjek-up ({pending.length}) <span aria-hidden="true">→</span>
            </Button>
          )
        }
      />
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter shows …</p>}
      {loaded && pending.length === 0 && <EmptyState>Ingen shows venter på tjek-up for {artistName}.</EmptyState>}

      {pending.length > 0 && (
        <section aria-label={`Tjek-up for ${artistName}`} className="flex flex-col gap-5 border border-ink bg-paper p-7">
          <p className="max-w-prose leading-relaxed text-muted normal-case">
            Klik på et show for at rette et felt. Din rettelse står på showet med det samme og går til koordinatoren, der
            retter SystemOne.
          </p>
          <TourplanTable
            label={`Tjek-up for ${artistName}`}
            shows={pending}
            corrections={corrections}
            selectedId={openId}
            onSelect={(show) => setOpenId(show.id)}
          />
        </section>
      )}
      <CorrectionPanel
        show={open}
        corrections={corrections ?? []}
        checkup
        onClose={() => setOpenId(null)}
        onMove={(delta) => setOpenId(neighbour(pending, openId, delta))}
        onSaved={load}
      />
    </>
  );
}
