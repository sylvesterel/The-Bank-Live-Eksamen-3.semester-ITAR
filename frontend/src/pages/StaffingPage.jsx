import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Notice, { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import OutOfSync from '../components/OutOfSync.jsx';
import Section from '../components/Section.jsx';
import SetupMembers from '../components/SetupMembers.jsx';
import StaffingShow from '../components/StaffingShow.jsx';
import Tabs from '../components/Tabs.jsx';
import { dateText, dueText, place, plural } from '../format.js';
import useList from '../useList.js';

// Notifikationen om afvisninger. "Set" sender præcis de viste, så en afvisning, der kom imens, ikke forsvinder uset.
function Declines({ declines, onSeen }) {
  if (declines.length === 0) return null;
  return (
    <Section title="Nye afvisninger">
      <ul className="flex flex-col gap-2 normal-case">
        {declines.map((d) => (
          <li key={`${d.showId}-${d.freelancerId}`}>
            <span className="font-medium">{d.name}</span> kan ikke {dateText(d.startDate, d.endDate)}, {place(d)}: "{d.reason}"
            <span className="text-muted"> · {dueText(d.answeredAt)}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="self-start" onClick={onSeen}>
        Set <span aria-hidden="true">✓</span>
      </Button>
    </Section>
  );
}

// Én mail per freelancer for alle godkendte shows; den produktionsansvarliges egen tekst står øverst (constitution I).
// Fjernelser sendes uanset godkendelse, fordi freelanceren allerede er taget af showet (FR-020).
// Højst én sort primær ad gangen (ui-guidelines): mens der er shows til godkendelse, er "Godkend alle" den.
function Send({ artistId, shows, primary, run, onSent }) {
  const asked = shows.filter((s) => s.state !== 'approve').flatMap((s) => s.members.filter((m) => m.isActive && m.state === 'unsent'));
  const waiting = new Set([...asked, ...shows.flatMap((s) => s.removals)].map((m) => m.freelancerId));
  if (waiting.size === 0) return null;

  async function submit(event) {
    event.preventDefault();
    const message = new FormData(event.currentTarget).get('message').trim();
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artistId}/staffing/send`, { method: 'POST', body: message ? { message } : {} });
    });
    const removed = result?.removed ? ` og ${plural(result.removed, 'fjernelse', 'fjernelser')}` : '';
    if (ok) onSent(`Sendt til ${plural(result.freelancers, 'freelancer', 'freelancere')} om ${plural(result.shows, 'show', 'shows')}${removed}.`);
  }

  return (
    <Section title="Send mail">
      <form onSubmit={submit} className="flex max-w-2xl flex-col gap-5">
        <Field as="textarea" label="Personlig tekst (valgfri)" name="message" rows={3} maxLength={2000} />
        <Button type="submit" variant={primary ? 'primary' : 'ghost'} className="self-start">
          Send mail til {plural(waiting.size, 'freelancer', 'freelancere')} <span aria-hidden="true">→</span>
        </Button>
      </form>
    </Section>
  );
}

// Setuppets freelancere rettes her midt i godkendelsen (FR-006), med samme komponenter som artistsiden. Sammenfoldet, fordi
// det sker sjældnere end ændringer på det enkelte show. Bemandingen hentes igen, når et setup eller showene ændres.
function Setups({ artistId, onChanged, staffing }) {
  const { list: artist, error, run, load } = useList(`/api/artists/${artistId}`);
  // En opdatering af ét show ændrer artistens tal, så de hentes igen, hver gang bemandingen er hentet igen
  useEffect(() => {
    load();
  }, [staffing, load]);
  const runAndReload = async (request) => {
    const ok = await run(request);
    if (ok) await onChanged();
    return ok;
  };
  // Masseopdateringen står synligt over listen: den springer manuelt ændrede shows over, som får en notits per show
  return (
    <>
      {artist && <OutOfSync artist={artist} run={runAndReload} />}
      <details className="group flex flex-col gap-5">
        <summary className="inline-flex cursor-pointer items-center gap-4 self-start border border-current px-3 py-1.5 uppercase hover:border-mint hover:bg-mint group-open:mb-5 [&::-webkit-details-marker]:hidden">
          Ret setuppets freelancere <span aria-hidden="true" className="group-open:rotate-90">→</span>
        </summary>
        <div className="flex flex-col gap-5">
          <ErrorText>{error}</ErrorText>
          {artist?.setups.map((setup) => (
            <SetupMembers key={setup.id} setup={setup} run={runAndReload} />
          ))}
        </div>
      </details>
    </>
  );
}

// Nye er det, der venter på den produktionsansvarlige (godkend, send eller find afløser); sendt er færdigt, indtil
// nogen svarer nej. Valget står i URL'en, så det overlever navigation (002 FR-045).
const views = [
  { id: 'nye', label: 'Nye', shows: (s) => s.state !== 'sent' },
  { id: 'sendt', label: 'Sendt', shows: (s) => s.state === 'sent' },
  { id: 'alle', label: 'Alle', shows: () => true },
];

export default function StaffingPage() {
  const { artistId } = useParams();
  const { list: data, error, run, load } = useList(`/api/artists/${artistId}/staffing`);
  const [notice, setNotice] = useState('');
  const [params, setParams] = useSearchParams();
  const view = views.find((v) => v.id === params.get('vis')) ?? views[0];
  const shows = data?.shows ?? [];
  const shown = shows.filter(view.shows);
  const toApprove = shows.filter((s) => s.state === 'approve');
  const name = data?.artist.name ?? 'Artist';

  async function approve(showIds) {
    setNotice('');
    const ok = await run(() => api(`/api/artists/${artistId}/staffing/approve`, { method: 'POST', body: { showIds } }));
    if (ok) setNotice(`${plural(showIds.length, 'show', 'shows')} er godkendt.`);
  }

  async function seen() {
    const declines = data.declines.map(({ showId, freelancerId, answeredAt }) => ({ showId, freelancerId, answeredAt }));
    if (await run(() => api(`/api/artists/${artistId}/staffing/declines/seen`, { method: 'POST', body: { declines } }))) {
      setNotice('Afvisningerne er markeret som set.');
    }
  }

  return (
    <>
      <PageHead
        crumbs={[['/opgaver', 'Opgaver']]}
        title={`Bemanding: ${name}`}
        action={
          toApprove.length > 0 && (
            // Kun de viste, så et show, der kom til imens, aldrig bliver godkendt uset
            <Button onClick={() => approve(toApprove.map((s) => s.id))}>
              Godkend alle ({toApprove.length}) <span aria-hidden="true">→</span>
            </Button>
          )
        }
        meta={
          data && (
            <>
              <span>
                <span className="text-label text-muted uppercase">Produktionsansvarlig </span>
                {data.artist.production?.name ?? 'Ingen'}
              </span>
              <Link to={`/artister/${artistId}`} className={textLink}>
                Artist →
              </Link>
            </>
          )
        }
      />
      <NavigationNotice />
      <Notice>{notice}</Notice>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <p className="text-muted normal-case">Henter shows …</p>}
      {data && <Declines declines={data.declines} onSeen={seen} />}
      {data && <Send artistId={artistId} shows={shows} primary={toApprove.length === 0} run={run} onSent={setNotice} />}
      {data && <Setups artistId={artistId} onChanged={load} staffing={data} />}
      {data && shows.length > 0 && (
        <Tabs
          label="Shows"
          value={view.id}
          onChange={(id) => setParams(id === 'nye' ? {} : { vis: id })}
          tabs={views.map((v) => ({ id: v.id, label: `${v.label} (${shows.filter(v.shows).length})` }))}
        />
      )}
      {data && shows.length === 0 && <EmptyState>Der er ingen kommende shows til bemanding for {name}.</EmptyState>}
      {data && shows.length > 0 && shown.length === 0 && (
        <EmptyState>{view.id === 'nye' ? `Alt for ${name} er sendt til freelancerne.` : 'Ingen shows her endnu.'}</EmptyState>
      )}
      {shown.map((show) => (
        <StaffingShow key={show.id} show={show} run={run} onApprove={approve} from={`Bemanding: ${name}`} />
      ))}
    </>
  );
}
