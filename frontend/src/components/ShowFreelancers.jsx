import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dueText } from '../format.js';
import AddShowFreelancer from './AddShowFreelancer.jsx';
import Button from './Button.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import Table, { Status } from './Table.jsx';

const person = (m) => `${m.name} · ${m.relation}`;
const textLink = 'cursor-pointer uppercase underline underline-offset-4 hover:bg-mint';
const who = (user) => user?.name ?? 'en slettet bruger';

// Hvor listen kommer fra, i den rækkefølge det betyder noget: en manuel ændring vejer tungere end låsen.
function Origin({ show }) {
  const parts = [
    show.freelancersEditedAt
      ? `Ændret manuelt ${dueText(show.freelancersEditedAt)} af ${who(show.freelancersEditedBy)}. Artistens masseopdatering springer showet over.`
      : `Kopieret fra ${show.systemoneName}. En ny freelancerliste ændrer ikke showet.`,
    show.freelancersLockedAt && `Låst ved afsendelse til agent ${dueText(show.freelancersLockedAt)} af ${who(show.freelancersLockedBy)}.`,
  ];
  return <p className="text-muted normal-case">{parts.filter(Boolean).join(' ')}</p>;
}

// Showets egen liste. En ny freelancerliste ændrer kun setuppet, så forskellen vises roligt (den kræver ikke handling nu).
// Et manuelt ændret show afviger fra setuppet med vilje, så opdateringen kræver en bekræftelse (den sletter ændringerne).
function Diff({ show, onSync }) {
  const [confirming, setConfirming] = useState(false);
  const { added, removed } = show.freelancersDiff;
  if (added.length + removed.length === 0) return null;
  const edited = Boolean(show.freelancersEditedAt);
  return (
    <div className="flex flex-col gap-3 normal-case">
      <h3 className="border-b border-ink pb-2 text-label text-muted uppercase">Afviger fra setuppet</h3>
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
      {confirming ? (
        <p className="flex flex-wrap items-center gap-3">
          Erstat de manuelle ændringer med setuppets freelancere?
          <button type="button" className={textLink} onClick={onSync}>
            Erstat
          </button>
          <button type="button" className={textLink} onClick={() => setConfirming(false)}>
            Annullér
          </button>
        </p>
      ) : (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => (edited ? setConfirming(true) : onSync())}>
          Opdatér til setuppets freelancere <span aria-hidden="true">→</span>
        </Button>
      )}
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

  async function remove(m) {
    setNotice('');
    const ok = await run(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}`, { method: 'DELETE' }));
    if (ok) setNotice(`${m.name} er fjernet fra showet.`);
  }

  return (
    <Section title="Freelancere">
      <Origin show={show} />
      <Notice>{notice}</Notice>
      <Diff show={show} onSync={sync} />
      {show.members.length === 0 && <p className="text-muted normal-case">Der er ingen freelancere på showet.</p>}
      {show.members.length > 0 && (
        <Table label="Freelancere på showet" headers={['Navn', 'Relation', 'Mail', 'Telefon', 'Status', '']}>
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
              <td className="text-right">
                {/* Kan fortrydes ved at tilføje igen, så der er ingen bekræftelse (FR-045) */}
                <button type="button" className={`text-label text-muted hover:text-ink ${textLink}`} onClick={() => remove(m)}>
                  Fjern<span className="sr-only"> {m.name} fra showet</span>
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <AddShowFreelancer show={show} run={run} onAdded={setNotice} />
    </Section>
  );
}
