import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dateText, dueText, place, weekday } from '../format.js';
import AddShowFreelancer from './AddShowFreelancer.jsx';
import AnswerState from './AnswerState.jsx';
import Button, { quietLink } from './Button.jsx';
import Notice from './Notice.jsx';
import Table from './Table.jsx';

// Showets trin hos den produktionsansvarlige. Intet er alert: et show, der venter, er arbejde, ikke en fejl.
const showStates = {
  approve: { label: 'Til godkendelse', className: 'border border-dashed border-ink' },
  send: { label: 'Klar til afsendelse', className: 'border border-ink' },
  sent: { label: 'Sendt', className: 'bg-mint' },
};

const who = (user) => user?.name ?? 'en slettet bruger';

function Answer({ member: m }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-2">
        <AnswerState state={m.state} />
        {m.state === 'awaiting' && <span className="text-muted">Frist {dueText(m.dueAt)}</span>}
      </span>
      {m.reason && <span className="whitespace-normal">"{m.reason}"</span>}
    </span>
  );
}

// Et show med sine freelancere. Freelancerne rettes her som på showsiden (002 FR-054); setuppet rettes på artistsiden.
export default function StaffingShow({ show, run, onApprove }) {
  const [notice, setNotice] = useState('');
  const look = showStates[show.state];

  async function remove(m) {
    setNotice('');
    const ok = await run(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}`, { method: 'DELETE' }));
    if (ok) setNotice(`${m.name} er fjernet fra showet.`);
  }

  return (
    <section aria-label={`${dateText(show.startDate, show.endDate)} ${place(show)}`} className="flex flex-col gap-4 border border-ink bg-paper p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 normal-case">
          <Link to={`/shows/${show.id}`} className="font-display text-lg font-semibold hover:bg-mint">
            {weekday(show.startDate, show.endDate)} {dateText(show.startDate, show.endDate)}
          </Link>
          <span>{[show.timeText, place(show)].filter(Boolean).join(' · ')}</span>
          <span className="text-muted">{show.setupName}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-1.5 py-0.5 text-label whitespace-nowrap ${look.className}`}>{look.label}</span>
          {show.state === 'approve' && (
            // Sekundær, så "Godkend alle" øverst er sidens eneste primære handling (ui-guidelines)
            <Button variant="ghost" size="sm" onClick={() => onApprove([show.id])}>
              Godkend <span aria-hidden="true">→</span>
            </Button>
          )}
        </div>
      </header>
      {show.approvedAt && (
        <p className="text-muted normal-case">
          Godkendt {dueText(show.approvedAt)} af {who(show.approvedBy)}
        </p>
      )}
      <Notice>{notice}</Notice>
      {show.members.length === 0 ? (
        <p className="text-muted normal-case">Der er ingen freelancere på showet.</p>
      ) : (
        <Table label="Freelancere på showet" headers={['Navn', 'Relation', 'Svar', '']} fixed>
          {show.members.map((m) => (
            <tr key={m.freelancerId} className="normal-case">
              <td className="font-medium">
                <Link to={`/freelancere/${m.freelancerId}`} className="hover:bg-mint">
                  {m.name}
                </Link>
                {!m.isActive && <span className="text-muted"> (deaktiveret)</span>}
              </td>
              <td>{m.relation}</td>
              <td>
                <Answer member={m} />
              </td>
              <td className="text-right">
                <button type="button" className={quietLink} onClick={() => remove(m)}>
                  Fjern<span className="sr-only"> {m.name} fra showet</span>
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {show.formerDeclines.length > 0 && (
        <ul className="flex flex-col gap-1 text-muted normal-case">
          {show.formerDeclines.map((d) => (
            <li key={d.freelancerId}>
              {d.name} kunne ikke ({dueText(d.answeredAt)}): "{d.reason}"
            </li>
          ))}
        </ul>
      )}
      {/* En spurgt freelancer, der er fjernet, får besked med næste "Send mail" (FR-020), så den venter stille her. */}
      {show.removals.length > 0 && (
        <ul className="flex flex-col gap-1 normal-case">
          {show.removals.map((r) => (
            <li key={r.freelancerId}>
              <span className="border border-dashed border-ink px-1.5 py-0.5 text-label uppercase">Fjernet</span> {r.name} får besked
              ved næste afsendelse
            </li>
          ))}
        </ul>
      )}
      <AddShowFreelancer show={show} run={run} onAdded={setNotice} />
    </section>
  );
}
