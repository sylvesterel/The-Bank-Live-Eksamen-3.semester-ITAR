import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dueText } from '../format.js';
import Button from './Button.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import Table, { Status } from './Table.jsx';

const person = (m) => `${m.name} · ${m.relation}`;

// Showets egen liste. En ny freelancerliste ændrer kun setuppet, så forskellen vises roligt (den kræver ikke handling nu).
function Diff({ show, onSync }) {
  const { added, removed } = show.freelancersDiff;
  if (added.length + removed.length === 0) return null;
  return (
    <div className="flex flex-col gap-3 normal-case">
      <h3 className="border-b border-ink pb-2 text-label text-muted uppercase">Setuppet har andre freelancere nu</h3>
      <ul className="flex flex-col gap-1">
        {added.map((m) => (
          <li key={`+${m.freelancerId}`}>
            <span aria-hidden="true">+ </span>
            <span className="sr-only">Kommer til: </span>
            {person(m)}
          </li>
        ))}
        {removed.map((m) => (
          <li key={`-${m.freelancerId}`} className="text-muted">
            <span aria-hidden="true">− </span>
            <span className="sr-only">Går fra: </span>
            {person(m)}
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="self-start" onClick={onSync}>
        Opdatér til setuppets freelancere <span aria-hidden="true">→</span>
      </Button>
    </div>
  );
}

export default function ShowFreelancers({ show, run }) {
  const [notice, setNotice] = useState('');

  async function sync() {
    let counts;
    const ok = await run(async () => {
      counts = await api(`/api/shows/${show.id}/freelancers/sync`, { method: 'POST' });
    });
    if (ok) setNotice(`Freelancerne er opdateret: ${counts.added} kom til, ${counts.removed} gik fra.`);
  }

  return (
    <Section title="Freelancere">
      <p className="text-muted normal-case">
        {show.freelancersLockedAt
          ? `Låst ved afsendelse til agent ${dueText(show.freelancersLockedAt)} af ${show.freelancersLockedBy?.name ?? 'en slettet bruger'}.`
          : `Kopieret fra ${show.systemoneName}. En ny freelancerliste ændrer ikke showet.`}
      </p>
      <Notice>{notice}</Notice>
      <Diff show={show} onSync={sync} />
      {show.members.length === 0 && <p className="text-muted normal-case">Der er ingen freelancere på showet.</p>}
      {show.members.length > 0 && (
        <Table label="Freelancere på showet" headers={['Navn', 'Relation', 'Mail', 'Telefon', 'Status']}>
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
  );
}
