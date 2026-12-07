import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import Button, { textLink } from '../components/Button.jsx';
import Confirm from '../components/Confirm.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import Notice, { NavigationNotice } from '../components/Notice.jsx';
import OutOfSync from '../components/OutOfSync.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import SetupMembers from '../components/SetupMembers.jsx';
import StaffingShow, { showAnchor, StaffingState } from '../components/StaffingShow.jsx';
import Tabs from '../components/Tabs.jsx';
import { dateText, dueText, place, plural } from '../format.js';
import useList from '../useList.js';

// Afvisningerne kræver en afløser, så de står øverst med vej til showet. "Markér som set" sender præcis de viste, så en
// afvisning, der kom imens, ikke forsvinder uset (FR-019).
function Declines({ declines, onSeen }) {
  if (declines.length === 0) return null;
  return (
    <Section title="Nye afvisninger">
      <ul className="flex flex-col gap-2 normal-case">
        {declines.map((d) => (
          <li key={`${d.showId}-${d.freelancerId}-${d.answeredAt}`}>
            <span className="font-medium">{d.name}</span> kan ikke{' '}
            <a href={`#${showAnchor(d.showId)}`} className={textLink}>
              {dateText(d.startDate, d.endDate)}, {place(d)}
            </a>
            : "{d.reason}"<span className="text-muted"> · {dueText(d.answeredAt)}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="self-start" onClick={onSeen}>
        Markér som set <span aria-hidden="true">✓</span>
      </Button>
    </Section>
  );
}

// Hvem næste mail går til: spurgte på godkendte shows og fjernede (FR-007, FR-020). To med samme navn får mailen med.
function recipients(shows) {
  const people = new Map();
  for (const s of shows) {
    if (s.state !== 'approve') for (const m of s.members) if (m.isActive && m.state === 'unsent') people.set(m.freelancerId, m);
    for (const r of s.removals) people.set(r.freelancerId, r);
  }
  const all = [...people.values()];
  const twice = (p) => all.filter((o) => o.name === p.name).length > 1;
  return all.map((p) => (twice(p) ? `${p.name} (${p.email})` : p.name)).sort((a, b) => a.localeCompare(b, 'da'));
}

// Én mail per freelancer for alle godkendte shows; den produktionsansvarliges egen tekst står øverst (constitution I).
// Afsendelsen kan ikke fortrydes, så den bekræftes med modtagerne, og det, der ikke kommer med, siges.
function Send({ artistId, shows, run, onSent }) {
  const [confirming, setConfirming] = useState(false);
  const names = recipients(shows);
  const unapproved = shows.filter((s) => s.state === 'approve').length;
  if (names.length === 0) return null;

  async function send(form) {
    setConfirming(false);
    const message = new FormData(form).get('message').trim();
    let result;
    const ok = await run(async () => {
      result = await api(`/api/artists/${artistId}/staffing/send`, { method: 'POST', body: message ? { message } : {} });
    });
    const removed = result?.removed ? ` og ${plural(result.removed, 'fjernelse', 'fjernelser')}` : '';
    if (ok) onSent(`Mail sendt til ${plural(result.freelancers, 'freelancer', 'freelancere')} om ${plural(result.shows, 'show', 'shows')}${removed}.`);
  }

  return (
    <section id="send" className="flex scroll-mt-5 flex-col gap-5 border border-ink bg-paper p-7">
      <h2 className="font-display text-2xl font-semibold tracking-display normal-case">Send mail til freelancerne</h2>
      <p className="max-w-prose leading-relaxed normal-case">
        {plural(names.length, 'freelancer', 'freelancere')} får én mail med alle deres shows og et link til at svare:{' '}
        {names.join(', ')}.
        {unapproved > 0 && (
          <span className="text-muted"> {plural(unapproved, 'show', 'shows')} til godkendelse kommer ikke med.</span>
        )}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setConfirming(true);
        }}
        className="flex max-w-2xl flex-col gap-5"
      >
        <Field as="textarea" label="Personlig tekst øverst i mailen (valgfri)" name="message" rows={3} maxLength={2000} />
        {confirming ? (
          <Confirm verb="Send" onConfirm={(event) => send(event.currentTarget.form)} onCancel={() => setConfirming(false)}>
            Send mail til {plural(names.length, 'freelancer', 'freelancere')} nu? Det kan ikke fortrydes.
          </Confirm>
        ) : (
          <Button type="submit" className="self-start">
            Send mail til {plural(names.length, 'freelancer', 'freelancere')} <span aria-hidden="true">→</span>
          </Button>
        )}
      </form>
    </section>
  );
}

// Setuppets freelancere rettes her midt i godkendelsen (FR-006), med samme komponenter som artistsiden. Sammenfoldet,
// fordi det sker sjældnere end ændringer på det enkelte show. Bemandingen hentes igen, når et setup ændres.
function Setups({ artistId, onChanged, staffing }) {
  const { list: artist, error, run, load } = useList(`/api/artists/${artistId}`);
  // En ændring af et show ændrer artistens tal, så de hentes igen, hver gang bemandingen er hentet igen
  useEffect(() => {
    load();
  }, [staffing, load]);
  const runAndReload = async (request) => {
    const ok = await run(request);
    if (ok) await onChanged();
    return ok;
  };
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

// "Kræver handling" er det, der venter på den produktionsansvarlige, med afløserne først, fordi en freelancer har sagt
// nej. Valget står i URL'en, så det overlever navigation (002 FR-045).
const order = { replace: 0, approve: 1, send: 2, sent: 3 };
const views = [
  { id: 'handling', label: 'Kræver handling', shows: (s) => s.state !== 'sent' },
  { id: 'sendt', label: 'Sendt', shows: (s) => s.state === 'sent' },
  { id: 'alle', label: 'Alle', shows: () => true },
];

// Showene vises i bidder, fordi mange kort gør siden tung; alle er hentet, så "Godkend alle" og modtagerne stadig regner
// på dem alle (004 FR-012, research §5).
const CHUNK = 20;

function Summary({ shows }) {
  return Object.keys(order)
    .map((state) => [state, shows.filter((s) => s.state === state).length])
    .filter(([, n]) => n > 0)
    .map(([state, n]) => (
      <span key={state} className="flex items-center gap-1.5">
        <span className="font-medium">{n}</span>
        <StaffingState state={state} />
      </span>
    ));
}

export default function StaffingPage() {
  const { artistId } = useParams();
  const { hash, state } = useLocation();
  const { list: data, error, run, load } = useList(`/api/artists/${artistId}/staffing`);
  const [notice, setNotice] = useState('');
  const [params, setParams] = useSearchParams();
  const view = views.find((v) => v.id === params.get('vis')) ?? views[0];
  const shows = data?.shows ?? [];
  const shown = shows.filter(view.shows).sort((a, b) => (view.id === 'handling' ? order[a.state] - order[b.state] : 0));
  const toApprove = shows.filter((s) => s.state === 'approve');
  const [count, setCount] = useState(CHUNK);
  // Et link til et show længere nede viser showene til og med det, så der er noget at rulle til
  const linked = hash ? shown.findIndex((s) => `#${showAnchor(s.id)}` === hash) + 1 : 0;
  const visible = shown.slice(0, Math.max(count, linked));
  const name = data?.artist.name ?? 'Artist';

  // Et link til et bestemt show (fra showsiden eller en afvisning) ruller dertil, når showene er hentet
  const loaded = Boolean(data);
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [loaded, hash]);

  // Med den overdragelse, siden viste, så et show, der er sendt til produktion igen imens, aldrig godkendes uset
  async function approve(shown) {
    setNotice('');
    const body = { shows: shown.map(({ id, productionAt }) => ({ id, productionAt })) };
    const ok = await run(() => api(`/api/artists/${artistId}/staffing/approve`, { method: 'POST', body }));
    if (ok) setNotice(`${plural(shown.length, 'show', 'shows')} er godkendt og kommer med i næste mail.`);
  }

  async function seen() {
    setNotice('');
    const declines = data.declines.map(({ showId, freelancerId, answeredAt }) => ({ showId, freelancerId, answeredAt }));
    if (await run(() => api(`/api/artists/${artistId}/staffing/declines/seen`, { method: 'POST', body: { declines } }))) {
      setNotice('Afvisningerne er markeret som set.');
    }
  }

  const sending = data && recipients(shows).length > 0;

  return (
    <>
      <PageHead
        crumbs={[state?.from ?? ['/bemanding', 'Bemanding']]}
        title={name}
        action={
          toApprove.length > 0 ? (
            // Kun de viste, så et show, der kom til imens, aldrig bliver godkendt uset
            <Button onClick={() => approve(toApprove)}>
              Godkend alle ({toApprove.length}) <span aria-hidden="true">→</span>
            </Button>
          ) : (
            sending && (
              <Button as="a" href="#send">
                Til afsendelse <span aria-hidden="true">↓</span>
              </Button>
            )
          )
        }
        meta={
          data && (
            <>
              <span>
                <span className="text-label text-muted uppercase">Produktionsansvarlig </span>
                {data.artist.production?.name ?? (
                  <Link to={`/artister/${artistId}/rediger`} className={textLink}>
                    Vælg →
                  </Link>
                )}
              </span>
              <Summary shows={shows} />
              <Link to={`/artister/${artistId}`} className={textLink}>
                Artistside →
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
      {data && <Setups artistId={artistId} onChanged={load} staffing={data} />}
      {data && shows.length > 0 && (
        <Tabs
          label="Shows"
          value={view.id}
          onChange={(id) => setParams(id === 'handling' ? {} : { vis: id })}
          tabs={views.map((v) => ({ id: v.id, label: `${v.label} (${shows.filter(v.shows).length})` }))}
        />
      )}
      {data && shows.length === 0 && (
        <EmptyState>
          {name} har ingen kommende shows til bemanding. Shows kommer hertil, når koordinatoren sender artisten til
          produktion i ugens runde.
        </EmptyState>
      )}
      {data && shows.length > 0 && shown.length === 0 && (
        <EmptyState>{view.id === 'handling' ? `Alt for ${name} er sendt til freelancerne. Svarene står under "Sendt".` : 'Ingen shows her.'}</EmptyState>
      )}
      {visible.map((show) => (
        <StaffingShow key={show.id} artistId={artistId} show={show} reload={load} from={name} />
      ))}
      {visible.length < shown.length && (
        <Button variant="ghost" className="self-start" onClick={() => setCount(visible.length + CHUNK)}>
          Vis flere ({visible.length} af {shown.length}) <span aria-hidden="true">↓</span>
        </Button>
      )}
      {data && <Send
          artistId={artistId}
          shows={shows}
          run={run}
          onSent={(text) => {
            // Afsendelsen forsvinder, når alt er sendt, så kvitteringen øverst skal ses
            setNotice(text);
            window.scrollTo({ top: 0 });
          }}
        />}
    </>
  );
}
