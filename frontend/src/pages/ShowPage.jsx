import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Button from '../components/Button.jsx';
import CorrectionPanel from '../components/CorrectionPanel.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import ShowHistory from '../components/ShowHistory.jsx';
import { Badges } from '../components/ShowTable.jsx';
import Table, { Status } from '../components/Table.jsx';
import { dateText, feeText, weekday } from '../format.js';
import useList from '../useList.js';

const linkClass = 'underline underline-offset-4 hover:bg-mint';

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
          <Link key="artist" to={`/artister/${show.artistId}`} className={linkClass}>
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

export default function ShowPage() {
  const { id } = useParams();
  const { list: show, error, load } = useList(`/api/shows/${id}`);
  const [correcting, setCorrecting] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-3">
        <PageHead
          crumbs={[['/shows', 'Shows']]}
          title={show?.venue ?? 'Show'}
          action={
            show && (
              <Button variant="ghost" onClick={() => setCorrecting(true)}>
                Ret show <span aria-hidden="true">→</span>
              </Button>
            )
          }
        />
        {show && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] normal-case">
            <span>{[longDate(show), show.timeText, `${show.venue}, ${show.city}`].filter(Boolean).join(' · ')}</span>
            <Badges show={show} />
          </div>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      {!show && !error && <p className="text-muted normal-case">Henter show …</p>}

      {show && (
        <>
          <Section title="Showdata">
            <Facts show={show} />
          </Section>

          <Section title="Freelancere">
            {show.members.length === 0 && <p className="text-muted normal-case">Der er ingen freelancere i {show.systemoneName}.</p>}
            {show.members.length > 0 && (
              <Table label={`Freelancere i ${show.systemoneName}`} headers={['Navn', 'Relation', 'Mail', 'Telefon', 'Status']}>
                {show.members.map((m) => (
                  <tr key={m.freelancerId} className="normal-case">
                    <td className="font-medium">
                      <Link to={`/freelancere/${m.freelancerId}`} className="hover:bg-mint">
                        {m.name}
                      </Link>
                    </td>
                    <td>{m.relation}</td>
                    <td>
                      <a href={`mailto:${m.email}`} className="hover:bg-mint">
                        {m.email}
                      </a>
                    </td>
                    <td>{m.phone}</td>
                    <td>
                      <Status active={m.isActive} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>

          <ShowHistory show={show} />
        </>
      )}

      <CorrectionPanel show={correcting ? show : null} corrections={show?.corrections} onClose={() => setCorrecting(false)} onSaved={load} />
    </>
  );
}
