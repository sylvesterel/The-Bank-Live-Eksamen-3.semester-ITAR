import { useEffect } from 'react';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import CheckupProgress from '../components/CheckupProgress.jsx';
import CorrectionPanel, { neighbour, splitColumns } from '../components/CorrectionPanel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import TourplanTable, { sortForReview } from '../components/TourplanTable.jsx';
import { dueText } from '../format.js';
import useTourplan, { showsAt, useOpenShow } from '../useTourplan.js';

// "Godkend og næste": videre til agentens næste tjek-up; uden flere bliver hun her og ser sine godkendelser.
async function nextPath(artistId) {
  const tasks = await api('/api/tasks').catch(() => []);
  const next = tasks.find((t) => t.type === 'checkup' && t.mine && t.artist && String(t.artist.id) !== artistId);
  return next ? `/opgaver/tjek-up/${next.artist.id}` : null;
}

// Seneste godkendelse blandt de godkendte shows (GET /api/shows: agentApprovedAt/-By på ændringer i step checked).
function lastApproval(shows) {
  return shows.flatMap((s) => s.changes).reduce((last, c) => (!last || c.agentApprovedAt > last.agentApprovedAt ? c : last), null);
}

function Part({ title, note, children }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="border-b border-ink pb-2 text-label text-muted">{title}</h2>
      {note && <p className="max-w-prose leading-relaxed text-muted normal-case">{note}</p>}
      {children}
    </div>
  );
}

// key nulstiller siden, når "Godkend og næste" skifter artist, så den forrige artists shows aldrig står under den nye titel.
export default function CheckupPage() {
  const { artistId } = useParams();
  return <Checkup key={artistId} artistId={artistId} />;
}

function Checkup({ artistId }) {
  const me = useOutletContext();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { shows, corrections, error, run, load } = useTourplan(`/api/shows?artistId=${artistId}`);
  const [openId, setOpenId] = useOpenShow();
  const loaded = shows && corrections;
  // Sendte ændringer venter på agenten; godkendte kan hun stadig rette, indtil koordinatoren sender artisten videre.
  const pending = loaded ? sortForReview(showsAt(shows, 'sent')) : [];
  const checked = loaded ? sortForReview(showsAt(shows, 'checked')) : [];
  const all = [...pending, ...checked];
  const open = all.find((s) => s.id === openId) ?? null;
  const artistName = shows?.[0]?.artistName ?? 'Artist';
  const approval = lastApproval(checked);
  const approver = approval?.agentApprovedBy;

  useEffect(() => {
    if (loaded && openId && !open) setOpenId(null);
  });

  // Altid de viste shows, så en ændring sendt efter sidens indlæsning aldrig bliver godkendt uset.
  async function approve() {
    const body = { stage: 'agent', artistId: Number(artistId), showIds: pending.map((s) => s.id) };
    if (!(await run(() => api('/api/show-changes/approve', { method: 'POST', body })))) return;
    const notice = `Tjek-up for ${artistName} er godkendt.`;
    navigate((await nextPath(artistId)) ?? pathname, { replace: true, state: { notice } });
  }

  const list = (label, rows) => (
    <TourplanTable label={label} shows={rows} corrections={corrections} selectedId={openId} onSelect={(show) => setOpenId(show.id)} />
  );

  return (
    <>
      <PageHead
        crumbs={[['/opgaver', 'Opgaver']]}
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
      <NavigationNotice />
      {/* key: hentes igen, når en godkendelse flytter shows fra den ene del til den anden. */}
      <CheckupProgress key={pending.length} artistId={artistId} />
      <ErrorText>{error}</ErrorText>
      {!loaded && !error && <p className="text-muted">Henter shows …</p>}
      {loaded && all.length === 0 && <EmptyState>Ingen shows venter på tjek-up for {artistName}.</EmptyState>}

      {all.length > 0 && (
        <section aria-label={`Tjek-up for ${artistName}`} className={`grid border border-ink bg-paper ${open ? splitColumns : ''}`}>
          <div className="flex min-w-0 flex-col gap-9 p-7">
            {pending.length > 0 ? (
              <Part
                title={`Til godkendelse (${pending.length})`}
                note="Tjek hver ændring. Klik på et show for at se alle felter og rette det, der er forkert. Din rettelse står på showet med det samme og går til koordinatoren, der retter SystemOne."
              >
                {list(`Til godkendelse for ${artistName}`, pending)}
              </Part>
            ) : (
              <p className="max-w-prose leading-relaxed normal-case">
                Du har godkendt alt for {artistName}. Du kan stadig rette et show, indtil koordinatoren sender {artistName} videre.
              </p>
            )}
            {checked.length > 0 && (
              <Part
                title={`Godkendt af ${approver && approver.id !== me?.id ? approver.name : 'dig'} (${checked.length})`}
                note={approval?.agentApprovedAt && `Godkendt ${dueText(approval.agentApprovedAt)}. Kan rettes, indtil koordinatoren sender ${artistName} videre.`}
              >
                {list(`Godkendt for ${artistName}`, checked)}
              </Part>
            )}
          </div>
          <CorrectionPanel
            docked
            show={open}
            corrections={corrections ?? []}
            checkup
            onClose={() => setOpenId(null)}
            onMove={(delta) => setOpenId(neighbour(all, openId, delta))}
            onSaved={load}
          />
        </section>
      )}
    </>
  );
}
