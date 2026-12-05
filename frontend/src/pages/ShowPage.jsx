import { Link, useParams } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import { Badges } from '../components/ShowTable.jsx';
import Table from '../components/Table.jsx';
import { dateText, feeText, weekday } from '../format.js';
import useList from '../useList.js';

const linkClass = 'underline underline-offset-4 hover:bg-mint';

const kindText = { new: 'Nyt show', missing: 'Mangler i SystemOne', returned: 'Tilbage i SystemOne' };
const stepText = {
  coordinator: 'Afventer koordinator',
  ready: 'Godkendt af koordinator',
  sent: 'Sendt til agent',
  approved: 'Godkendt af agent',
};
const resolutionText = { done: 'Rettet i SystemOne', import: 'Lukket af import', rejected: 'Afvist' };

const changeText = (c) => kindText[c.kind] ?? `${c.label}: ${c.oldValue ?? '–'} → ${c.newValue ?? '–'}`;

function Facts({ show }) {
  const facts = [
    ['Dag', weekday(show.startDate, show.endDate)],
    ['Dato', dateText(show.startDate, show.endDate)],
    ['Tid', show.timeText],
    ['Setlængde', show.setLength],
    ['Venue', show.venue],
    ['By', show.city],
    ['Scene', show.stage],
    [
      'Artist',
      <Link key="artist" to={`/artister/${show.artistId}`} className={linkClass}>
        {show.artistName}
      </Link>,
    ],
    ['Setup', show.systemoneName],
    ['Setup-tekst', show.setupText],
    ['Noter', show.notes],
    ['Status', show.systemoneStatus],
    ['Honorar', feeText(show.fee)],
    ['Breakeven', feeText(show.breakeven)],
    ['Valuta', show.currency],
    ['Synlighed', show.visibility],
    ['Agent', show.agent?.name ?? 'Ingen agent valgt'],
  ];
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-1 border-b border-soft pb-3">
          <dt className="text-[11px] text-muted">{label}</dt>
          <dd className="normal-case">{value || '–'}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ShowPage() {
  const { id } = useParams();
  const { list: show, error } = useList(`/api/shows/${id}`);

  return (
    <>
      <Link to="/shows" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Shows
      </Link>
      <PageHead title={show?.venue ?? 'Show'} num="/04" />
      <ErrorText>{error}</ErrorText>
      {!show && !error && <p className="text-muted">Henter show …</p>}

      {show && (
        <>
          <Section title="Showdata">
            <div className="flex flex-wrap gap-1.5">
              <Badges show={show} />
            </div>
            <Facts show={show} />
          </Section>

          <Section title={`Freelancere i ${show.systemoneName}`}>
            {show.members.length === 0 && <EmptyState>Der er ingen freelancere i setuppet.</EmptyState>}
            {show.members.length > 0 && (
              <Table label="Freelancere" headers={['Navn', 'Relation', 'Mail', 'Telefon']}>
                {show.members.map((m) => (
                  <tr key={m.freelancerId}>
                    <td className="font-display text-lg font-semibold normal-case">
                      <Link to={`/freelancere/${m.freelancerId}`} className={linkClass}>
                        {m.name}
                      </Link>
                    </td>
                    <td className="normal-case">{m.relation}</td>
                    <td className="normal-case">{m.email}</td>
                    <td className="whitespace-nowrap">{m.phone}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>

          <Section title="Ændringer">
            {show.changes.length === 0 && <EmptyState>Showet har ingen ændringer, der venter.</EmptyState>}
            <ul className="flex flex-col gap-1 normal-case">
              {show.changes.map((c) => (
                <li key={c.id}>
                  {changeText(c)} <span className="text-muted">· {stepText[c.step]}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Rettelser">
            {show.corrections.length === 0 && <EmptyState>Showet har ingen rettelser.</EmptyState>}
            <ul className="flex flex-col gap-1 normal-case">
              {show.corrections.map((c) => (
                <li key={c.id}>
                  {c.label}: {c.systemoneValue ?? '–'} → {c.correctedValue ?? '–'}{' '}
                  <span className="text-muted">
                    · {c.createdBy.name} · {c.resolution ? resolutionText[c.resolution] : 'Åben'}
                    {c.rejectReason && `: ${c.rejectReason}`}
                    {c.applied && !c.resolution && ' · allerede ændret i Back Office'}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </>
  );
}
