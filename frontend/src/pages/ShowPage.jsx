import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../api.js';
import Button, { actionLink, textLink } from '../components/Button.jsx';
import CorrectionPanel from '../components/CorrectionPanel.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import ShowFreelancers from '../components/ShowFreelancers.jsx';
import ShowHistory from '../components/ShowHistory.jsx';
import { Badges } from '../components/ShowTable.jsx';
import { dateText, dueText, weekday, who } from '../format.js';
import { fieldGroups } from '../showFields.js';
import useList from '../useList.js';

function longDate(show) {
  const day = weekday(show.startDate, show.endDate);
  const date = dateText(show.startDate, show.endDate);
  return day === 'Flere dage' ? date : `${day} ${date}`;
}

// Felterne, grupperne og deres navne kommer fra showFields.js, så et felt hedder det samme her, i panelet og i
// rettelserne. "Artist og setup" fører til artisten, og agenten, som ikke er et SystemOne-felt, står under Optræden.
function groups(show) {
  return fieldGroups.map((group) => ({
    title: group.title,
    facts: [
      ...group.fields.map(({ key, label, value }) => [
        label,
        key === 'setup' ? (
          <Link key={key} to={`/artister/${show.artistId}`} className={textLink}>
            {value(show)}
          </Link>
        ) : (
          value(show)
        ),
      ]),
      ...(group.fields.some((f) => f.key === 'setup') ? [['Agent', show.agent?.name ?? 'Ingen agent valgt']] : []),
    ],
  }));
}

// Navn og værdi på samme linje, så de mange korte værdier ikke fylder to linjer hver; en lang værdi (noter) brydes
// ned under navnet. Et tomt felt står dæmpet, så øjet går til dem, der har en værdi.
function Facts({ show }) {
  return (
    <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
      {groups(show).map((group) => (
        <div key={group.title} className="flex flex-col">
          <h3 className="border-b border-ink pb-2 text-label text-muted">{group.title}</h3>
          <dl>
            {group.facts.map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-soft py-1.5">
                <dt className="text-label text-muted">{label}</dt>
                <dd className={`break-words normal-case ${value ? '' : 'text-muted'}`}>{value || '–'}</dd>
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
        Taget ud af runden {dueText(show.sendExcludedAt)} af {who(show.sendExcludedBy)}.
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
  // Åbnet fra bemandingen fører brødkrummen tilbage dertil (003 FR-024)
  const from = useLocation().state?.from;

  return (
    <>
      <PageHead
        crumbs={[from ?? ['/shows', 'Shows']]}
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

          <ShowFreelancers show={show} reload={load} />

          <ShowHistory show={show} />
        </>
      )}

      <CorrectionPanel show={correcting ? show : null} corrections={show?.corrections} onClose={() => setCorrecting(false)} onSaved={load} />
    </>
  );
}
