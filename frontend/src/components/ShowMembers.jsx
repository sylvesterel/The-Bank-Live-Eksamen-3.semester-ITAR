import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { dueText } from '../format.js';
import AddShowFreelancer, { SwapRow } from './AddShowFreelancer.jsx';
import { DoubleBooked, MemberAnswer } from './AnswerState.jsx';
import { quietLink } from './Button.jsx';
import Confirm from './Confirm.jsx';
import FreelancersDiff from './FreelancersDiff.jsx';
import Table from './Table.jsx';
import Tag from './Tag.jsx';

const headers = ['Navn', 'Rolle', 'Telefon', 'Svar', ''];

function Label({ children }) {
  return <h3 className="border-b border-ink pb-2 text-label text-muted uppercase">{children}</h3>;
}

// Mailen skiller to freelancere med samme navn ad og står derfor kun under navnet, når navnet går igen på showet;
// ellers ligger den i title, så hver række er én linje.
function Person({ id, name, email, twin = false }) {
  return (
    <>
      <Link to={`/freelancere/${id}`} title={email} className="font-medium hover:bg-mint">
        {name}
      </Link>
      {email && twin && <span className="block text-muted">{email}</span>}
    </>
  );
}

// Svar, der kræver opfølgning, har deres handlinger fremme; på de andre rækker kommer de frem, når musen eller
// fokus er på rækken, så ti rækker ikke står med tredive links. Uden mus (touch) står de altid.
const followUp = new Set(['declined', 'awaiting', 'assumed']);
const tucked = 'pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100';

// Et shows freelancere med svar, og det man gør ved dem: registrere "Kan", skifte, fjerne og tilføje. Det samme på
// showsiden og i bemandingen (002 FR-054, 003 FR-025–027). members har svaret med; run og onDone er kortets, så
// fejl og kvittering står ved showet.
export default function ShowMembers({ show, members, formerDeclines = [], removals = [], run, onDone }) {
  const [swapping, setSwapping] = useState(null);
  const [removing, setRemoving] = useState(null);

  async function act(request, text) {
    if (await run(request)) onDone(text);
  }
  const accept = (m) =>
    act(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}/accept`, { method: 'POST' }), `${m.name} står nu som "Kan".`);
  async function remove(m) {
    setRemoving(null);
    const told = m.state && m.state !== 'unsent' ? ` ${m.name} får besked ved næste afsendelse.` : '';
    await act(() => api(`/api/shows/${show.id}/freelancers/${m.freelancerId}`, { method: 'DELETE' }), `${m.name} er fjernet fra showet.${told}`);
  }

  return (
    <div className="flex flex-col gap-5 normal-case">
      <FreelancersDiff show={show} run={run} onSynced={onDone} />
      {members.length === 0 ? (
        <p className="text-muted">Der er ingen freelancere på showet.</p>
      ) : (
        <Table label="Freelancere på showet" headers={headers}>
          {members.map((m) => (
            <Fragment key={m.freelancerId}>
              <tr className="group align-top">
                <td className="whitespace-normal">
                  <Person id={m.freelancerId} name={m.name} email={m.email} twin={members.filter((o) => o.name === m.name).length > 1} />{' '}
                  <DoubleBooked alsoOn={m.alsoOn} />
                  {!m.isActive && (
                    <>
                      {' '}
                      <Tag look="idle">Deaktiveret</Tag>
                    </>
                  )}
                </td>
                <td>{m.relation}</td>
                <td>
                  {m.phone && (
                    <a href={`tel:${m.phone}`} className="hover:bg-mint">
                      {m.phone}
                    </a>
                  )}
                </td>
                <td>
                  <MemberAnswer member={m} />
                </td>
                <td className="text-right">
                  <span className={`flex justify-end gap-4 ${followUp.has(m.state) ? '' : tucked}`}>
                    {/* Fx efter et opkald, uden at spørge freelanceren (003 FR-027) */}
                    {m.state !== 'accepted' && (
                      <button type="button" className={quietLink} onClick={() => accept(m)}>
                        Registrér kan<span className="sr-only"> for {m.name}</span>
                      </button>
                    )}
                    <button type="button" className={quietLink} onClick={() => setSwapping(m.freelancerId)}>
                      Skift<span className="sr-only"> {m.name}</span>
                    </button>
                    <button
                      type="button"
                      className={quietLink}
                      // Kun en spurgt freelancer får besked om fjernelsen; ellers kan den fortrydes ved at tilføje igen.
                      onClick={() => (m.state && m.state !== 'unsent' ? setRemoving(m.freelancerId) : remove(m))}
                    >
                      Fjern<span className="sr-only"> {m.name} fra showet</span>
                    </button>
                  </span>
                </td>
              </tr>
              {removing === m.freelancerId && (
                <tr>
                  <td colSpan={headers.length} className="whitespace-normal">
                    <Confirm verb="Fjern" onConfirm={() => remove(m)} onCancel={() => setRemoving(null)}>
                      Fjern {m.name} fra showet? {m.name} er spurgt og får besked om fjernelsen ved næste afsendelse.
                    </Confirm>
                  </td>
                </tr>
              )}
              {swapping === m.freelancerId && (
                <SwapRow colSpan={headers.length} show={show} member={m} run={run} onDone={onDone} onClose={() => setSwapping(null)} />
              )}
            </Fragment>
          ))}
        </Table>
      )}
      {removals.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* Fjernelsen sendes med næste "Send mail" (003 FR-020), så den venter stille her */}
          <Label>Fjernet · får besked ved næste afsendelse</Label>
          <ul className="flex flex-col gap-1">
            {removals.map((r) => (
              <li key={r.freelancerId}>
                <Person id={r.freelancerId} name={r.name} />
                <span className="text-muted"> · {r.email}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {formerDeclines.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label>Har tidligere sagt nej</Label>
          <ul className="flex flex-col gap-1 text-muted">
            {formerDeclines.map((d) => (
              <li key={d.freelancerId}>
                {d.name} ({dueText(d.answeredAt)}): "{d.reason}"
              </li>
            ))}
          </ul>
        </div>
      )}
      <AddShowFreelancer show={show} run={run} onAdded={onDone} />
    </div>
  );
}
