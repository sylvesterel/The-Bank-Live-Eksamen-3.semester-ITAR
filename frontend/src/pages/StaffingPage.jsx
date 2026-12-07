import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Notice, { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import StaffingDeclines from '../components/StaffingDeclines.jsx';
import StaffingSend, { recipients } from '../components/StaffingSend.jsx';
import StaffingSetups from '../components/StaffingSetups.jsx';
import StaffingShow, { showAnchor, StaffingState } from '../components/StaffingShow.jsx';
import Tabs from '../components/Tabs.jsx';
import { plural } from '../format.js';
import useList from '../useList.js';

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
  const shows = data?.shows ?? [];
  // Et link til et bestemt show (fx et sendt show fra svar-matrixen eller historikken) åbner uden valgt visning den
  // første, der har showet, så linket altid lander på showet og ikke på en visning, det ikke er i
  const linkedShow = hash && shows.find((s) => `#${showAnchor(s.id)}` === hash);
  const view =
    views.find((v) => v.id === params.get('vis')) ?? (linkedShow && views.find((v) => v.shows(linkedShow))) ?? views[0];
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
      {data && <StaffingDeclines declines={data.declines} onSeen={seen} />}
      {data && <StaffingSetups artistId={artistId} onChanged={load} staffing={data} />}
      {data && shows.length > 0 && (
        <Tabs
          label="Shows"
          value={view.id}
          onChange={(id) => {
            // En ny fane starter forfra med den første bid
            setCount(CHUNK);
            setParams(id === 'handling' ? {} : { vis: id });
          }}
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
      {data && <StaffingSend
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
