import { Fragment, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api.js';
import { dateText, dueText, place, weekday } from '../format.js';
import AddShowFreelancer, { SwapRow } from './AddShowFreelancer.jsx';
import { MemberAnswer } from './AnswerState.jsx';
import FreelancersDiff from './FreelancersDiff.jsx';
import Button, { quietLink } from './Button.jsx';
import Notice from './Notice.jsx';
import Table from './Table.jsx';

// Showets trin hos den produktionsansvarlige. Kun en afvisning er alert, fordi den kræver en afløser (FR-015); et show,
// der venter, er arbejde, ikke en fejl.
const showStates = {
  approve: { label: 'Til godkendelse', className: 'border border-dashed border-ink' },
  send: { label: 'Klar til afsendelse', className: 'border border-ink' },
  replace: { label: 'Find afløser', className: 'bg-alert' },
  sent: { label: 'Sendt', className: 'bg-mint' },
};

// Det, den produktionsansvarlige skal vide om showet for at vælge folk (FR-024); honoraret hører ikke til her.
const details = (show) => [show.setLength, show.stage, show.setupText, show.systemoneStatus, show.notes].filter(Boolean).join(' · ');

const who = (user) => user?.name ?? 'en slettet bruger';

// Et show med sine freelancere. Freelancerne rettes her som på showsiden (002 FR-054); setuppet rettes på artistsiden.
export default function StaffingShow({ show, run, onApprove, from }) {
  const [notice, setNotice] = useState('');
  const [swapping, setSwapping] = useState(null);
  const { pathname } = useLocation();
  const look = showStates[show.state];

  async function accept(m) {
    setNotice('');
    const ok = await run(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}/accept`, { method: 'POST' }));
    if (ok) setNotice(`${m.name} står som "Kan".`);
  }

  async function remove(m) {
    setNotice('');
    const ok = await run(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}`, { method: 'DELETE' }));
    if (ok) setNotice(`${m.name} er fjernet fra showet.`);
  }

  return (
    <section aria-label={`${dateText(show.startDate, show.endDate)} ${place(show)}`} className="flex flex-col gap-4 border border-ink bg-paper p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 normal-case">
          {/* Brødkrummen på showet fører tilbage hertil, ikke til showlisten */}
          <Link to={`/shows/${show.id}`} state={{ from: [pathname, from] }} className="font-display text-lg font-semibold hover:bg-mint">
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
      {details(show) && <p className="max-w-prose normal-case">{details(show)}</p>}
      {show.approvedAt && (
        <p className="text-muted normal-case">
          Godkendt {dueText(show.approvedAt)} af {who(show.approvedBy)}
        </p>
      )}
      <Notice>{notice}</Notice>
      <FreelancersDiff show={show} run={run} onSynced={setNotice} />
      {show.members.length === 0 ? (
        <p className="text-muted normal-case">Der er ingen freelancere på showet.</p>
      ) : (
        <Table label="Freelancere på showet" headers={['Navn', 'Relation', 'Svar', '']} fixed>
          {show.members.map((m) => (
            <Fragment key={m.freelancerId}>
              <tr className="normal-case">
                <td className="font-medium">
                  <Link to={`/freelancere/${m.freelancerId}`} className="hover:bg-mint">
                    {m.name}
                  </Link>
                  {!m.isActive && <span className="text-muted"> (deaktiveret)</span>}
                </td>
                <td>{m.relation}</td>
                <td>
                  <MemberAnswer member={m} />
                </td>
                <td className="text-right">
                  <span className="flex justify-end gap-4">
                    {/* "Kan" for freelanceren, fx efter et opkald, uden at spørge (FR-027) */}
                    {m.state !== 'accepted' && (
                      <button type="button" className={quietLink} onClick={() => accept(m)}>
                        Kan<span className="sr-only"> registreres for {m.name}</span>
                      </button>
                    )}
                    <button type="button" className={quietLink} onClick={() => setSwapping(m.freelancerId)}>
                      Skift<span className="sr-only"> {m.name}</span>
                    </button>
                    <button type="button" className={quietLink} onClick={() => remove(m)}>
                      Fjern<span className="sr-only"> {m.name} fra showet</span>
                    </button>
                  </span>
                </td>
              </tr>
              {swapping === m.freelancerId && (
                <SwapRow colSpan={4} show={show} member={m} run={run} onDone={setNotice} onClose={() => setSwapping(null)} />
              )}
            </Fragment>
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
