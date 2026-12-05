import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button, { actionLink, textLink } from '../components/Button.jsx';
import CorrectionPanel from '../components/CorrectionPanel.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import ShowFreelancers from '../components/ShowFreelancers.jsx';
import ShowHistory from '../components/ShowHistory.jsx';
import { Badges } from '../components/ShowTable.jsx';
import { dateText, dueText, feeText, weekday } from '../format.js';
import useList from '../useList.js';

function longDate(show) {
  const day = weekday(show.startDate, show.endDate);
  const date = dateText(show.startDate, show.endDate);
  return day === 'Flere dage' ? date : `${day} ${date}`;
}

function groups(show) {
  return [
    {
      title: 'Hvornår og hvor',
      facts: [
        ['Dato', longDate(show)],
        ['Tid', show.timeText],
        ['Venue', show.venue],
        ['By', show.city],
        ['Scene', show.stage],
      ],
    },
    {
      title: 'Optræden',
      facts: [
        [
          'Artist',
          <Link key="artist" to={`/artister/${show.artistId}`} className={textLink}>
            {show.artistName}
          </Link>,
        ],
        ['Setup', show.systemoneName],
        ['Setlængde', show.setLength],
        ['Setup-tekst', show.setupText],
        ['Agent', show.agent?.name ?? 'Ingen agent valgt'],
      ],
    },
    {
      title: 'Økonomi',
      facts: [
        ['Honorar', feeText(show.fee)],
        ['Breakeven', feeText(show.breakeven)],
        ['Valuta', show.currency],
      ],
    },
    {
      title: 'SystemOne',
      facts: [
        ['Status', show.systemoneStatus],
        ['Synlighed', show.visibility],
        ['Noter', show.notes],
      ],
    },
  ];
}

function Facts({ show }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {groups(show).map((group) => (
        <div key={group.title} className="flex flex-col">
          <h3 className="border-b border-ink pb-2 text-label text-muted">{group.title}</h3>
          <dl>
            {group.facts.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 border-b border-soft py-2">
                <dt className="text-label text-muted">{label}</dt>
                <dd className="break-words normal-case">{value || '–'}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

// Taget ud af runden ved importen. Det kan kun fortrydes her, så det bekræftes først; ikke rødt, da intet venter.
function SendExcluded({ show, run }) {
  const [confirming, setConfirming] = useState(false);
  const include = () => run(() => api(`/api/shows/${show.id}/send-exclusion`, { method: 'DELETE' }));
  return (
    <p className="flex flex-wrap items-center gap-3 normal-case">
      <span className="border border-dashed border-ink px-1.5 py-0.5 text-label uppercase">Sendes ikke ud</span>
      <span className="text-muted">
        Taget ud af runden {dueText(show.sendExcludedAt)} af {show.sendExcludedBy?.name ?? 'en slettet bruger'}.
      </span>
      {confirming ? (
        <>
          Ændringerne kommer med i runden og sendes til agenten.
          <button type="button" className={actionLink} onClick={include}>
            Tag med
          </button>
          <button type="button" className={actionLink} onClick={() => setConfirming(false)}>
            Annullér
          </button>
        </>
      ) : (
        <button type="button" className={actionLink} onClick={() => setConfirming(true)}>
          Tag med i runden igen
        </button>
      )}
    </p>
  );
}

export default function ShowPage() {
  const { id } = useParams();
  const { list: show, error, load, run } = useList(`/api/shows/${id}`);
  const [correcting, setCorrecting] = useState(false);

  return (
    <>
      <PageHead
        crumbs={[['/shows', 'Shows']]}
        title={show?.venue || 'Show'}
        action={
          show && (
            <Button variant="ghost" onClick={() => setCorrecting(true)}>
              Ret show <span aria-hidden="true">→</span>
            </Button>
          )
        }
        meta={
          show && (
            <>
              {/* Venuet er titlen; toplinjen siger hvem, hvornår og hvilken by. */}
              <Link to={`/artister/${show.artistId}`} className={textLink}>
                {show.systemoneName ?? show.artistName}
              </Link>
              <span className="text-muted">·</span>
              <span>{[longDate(show), show.timeText, show.city].filter(Boolean).join(' · ')}</span>
              <Badges show={show} />
            </>
          )
        }
      />
      {show?.sendExcludedAt && <SendExcluded show={show} run={run} />}
      <ErrorText>{error}</ErrorText>
      {!show && !error && <p className="text-muted normal-case">Henter show …</p>}

      {show && (
        <>
          <Section title="Showdata">
            <Facts show={show} />
          </Section>

          <ShowFreelancers show={show} run={run} />

          <ShowHistory show={show} />
        </>
      )}

      <CorrectionPanel show={correcting ? show : null} corrections={show?.corrections} onClose={() => setCorrecting(false)} onSaved={load} />
    </>
  );
}
