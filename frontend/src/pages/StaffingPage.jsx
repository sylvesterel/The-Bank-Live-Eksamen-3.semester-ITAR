import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Notice, { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import StaffingShow from '../components/StaffingShow.jsx';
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
function Send({ artistId, shows, run, onSent }) {
  const waiting = new Set(shows.filter((s) => s.state === 'send').flatMap((s) => s.members.filter((m) => m.isActive && m.state === 'unsent').map((m) => m.freelancerId)));
  if (waiting.size === 0) return null;

  async function submit(event) {
    event.preventDefault();
    const message = new FormData(event.currentTarget).get('message').trim();
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artistId}/staffing/send`, { method: 'POST', body: message ? { message } : {} });
    });
    if (ok) onSent(`Sendt til ${plural(result.freelancers, 'freelancer', 'freelancere')} om ${plural(result.shows, 'show', 'shows')}.`);
  }

  return (
    <Section title="Send mail">
      <form onSubmit={submit} className="flex max-w-2xl flex-col gap-5">
        <Field as="textarea" label="Personlig tekst (valgfri)" name="message" rows={3} maxLength={2000} />
        <Button type="submit" className="self-start">
          Send mail til {plural(waiting.size, 'freelancer', 'freelancere')} <span aria-hidden="true">→</span>
        </Button>
      </form>
    </Section>
  );
}

export default function StaffingPage() {
  const { artistId } = useParams();
  const { list: data, error, run } = useList(`/api/artists/${artistId}/staffing`);
  const [notice, setNotice] = useState('');
  const shows = data?.shows ?? [];
  const toApprove = shows.filter((s) => s.state === 'approve');
  const name = data?.artist.name ?? 'Artist';

  async function approve(showIds) {
    setNotice('');
    const ok = await run(() => api(`/api/artists/${artistId}/staffing/approve`, { method: 'POST', body: { showIds } }));
    if (ok) setNotice(`${plural(showIds.length, 'show', 'shows')} er godkendt.`);
  }

  async function seen() {
    const declines = data.declines.map(({ showId, freelancerId }) => ({ showId, freelancerId }));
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
                Ret setuppets freelancere →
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
      {data && <Send artistId={artistId} shows={shows} run={run} onSent={setNotice} />}
      {data && shows.length === 0 && <EmptyState>Der er ingen kommende shows til bemanding for {name}.</EmptyState>}
      {shows.map((show) => (
        <StaffingShow key={show.id} show={show} run={run} onApprove={approve} />
      ))}
    </>
  );
}
