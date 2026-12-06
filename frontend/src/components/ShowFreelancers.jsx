import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dueText } from '../format.js';
import AddShowFreelancer, { SwapRow } from './AddShowFreelancer.jsx';
import { MemberAnswer } from './AnswerState.jsx';
import { quietLink } from './Button.jsx';
import FreelancersDiff from './FreelancersDiff.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import Table, { Status } from './Table.jsx';

const who = (user) => user?.name ?? 'en slettet bruger';

// Kun fakta om listen; intet vises, når den bare er kopieret fra setuppet.
function Origin({ show }) {
  const { staffing } = show;
  const parts = [
    staffing?.productionAt && `Sendt til produktion ${dueText(staffing.productionAt)}`,
    staffing?.approvedAt && `Freelancere godkendt ${dueText(staffing.approvedAt)} af ${who(staffing.approvedBy)}`,
    show.freelancersEditedAt && `Ændret manuelt ${dueText(show.freelancersEditedAt)} af ${who(show.freelancersEditedBy)}`,
    show.freelancersLockedAt && `Låst ${dueText(show.freelancersLockedAt)} af ${who(show.freelancersLockedBy)}`,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className="text-muted normal-case">{parts.join(' · ')}</p>;
}

export default function ShowFreelancers({ show, run }) {
  const [notice, setNotice] = useState('');
  const [swapping, setSwapping] = useState(null);
  const answers = new Map(show.staffing?.members.map((m) => [m.freelancerId, m]));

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
    <Section title="Freelancere">
      <Origin show={show} />
      <Notice>{notice}</Notice>
      <FreelancersDiff show={show} run={run} onSynced={setNotice} />
      {show.members.length === 0 && <p className="text-muted normal-case">Der er ingen freelancere på showet.</p>}
      {show.members.length > 0 && (
        <Table label="Freelancere på showet" headers={['Navn', 'Relation', 'Mail', 'Telefon', 'Status', 'Svar', '']}>
          {show.members.map((m) => (
            <Fragment key={m.freelancerId}>
              <tr className="normal-case">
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
                <td>
                  <MemberAnswer member={answers.get(m.freelancerId)} />
                </td>
                <td className="text-right">
                  {/* Kan fortrydes ved at tilføje igen, så der er ingen bekræftelse (FR-045) */}
                  <span className="flex justify-end gap-4">
                    {/* "Kan" for freelanceren, fx efter et opkald, uden at spørge (FR-027) */}
                    {answers.get(m.freelancerId)?.state !== 'accepted' && (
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
                <SwapRow colSpan={7} show={show} member={m} run={run} onDone={setNotice} onClose={() => setSwapping(null)} />
              )}
            </Fragment>
          ))}
        </Table>
      )}
      {show.staffing?.formerDeclines.length > 0 && (
        <ul className="flex flex-col gap-1 text-muted normal-case">
          {show.staffing.formerDeclines.map((d) => (
            <li key={d.freelancerId}>
              {d.name} kunne ikke ({dueText(d.answeredAt)}): "{d.reason}"
            </li>
          ))}
        </ul>
      )}
      <AddShowFreelancer show={show} run={run} onAdded={setNotice} />
    </Section>
  );
}
