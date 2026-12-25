import { useState } from 'react';
import { Link } from 'react-router';
import { dueText, plural } from '../../format.js';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';
import Section from '../Section.jsx';
import Table from '../Table.jsx';
import ArtistRow from './ArtistRow.jsx';
import ArtistState, { CheckupDue, MissingAgent } from './ArtistState.jsx';

const released = (a) => a.releasedAt && `Sendt videre${a.releasedBy ? ` af ${a.releasedBy.name}` : ''}, ${dueText(a.releasedAt)}`;

const headers = ['Artist', 'Agent', 'Status', 'Frist', ''];

// Trin 5: status per artist med agent og frist. Selve tjek-up'en laves af agenten på sin egen side, eller af
// koordinatoren, der har overtaget den (005).
// En tjekket artist kan sendes videre og til produktion med det samme, så én agent, der ikke svarer, ikke holder de andre.
export default function CheckupsStep({ round, onChanged }) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const done = (text) => {
    setNotice(text);
    onChanged();
  };

  if (round.artists.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen artister blev sendt til agenterne i runden.</p>;
  }
  return (
    <Section label="Artister i runden">
      <Notice>{notice}</Notice>
      <ErrorText>{error}</ErrorText>
      <Table label="Agenternes tjek-up" headers={headers}>
        {round.artists.map((a) => (
          <ArtistRow key={a.artistId} round={round} artist={a} columns={headers.length} onDone={done} onError={setError}>
            <td className="normal-case">
              <Link to={`/opgaver/tjek-up/${a.artistId}`} className="font-medium underline-offset-4 hover:underline">
                {a.name}
              </Link>
            </td>
            <td className="normal-case">
              {/* Den, der overtog, er den ansvarlige nu (005 FR-007); agenten står ved hover */}
              {a.checkupBy ? (
                <span title={a.agent ? `Agent: ${a.agent.name}` : undefined}>
                  {a.checkupBy.name} <span className="text-muted">· overtaget</span>
                </span>
              ) : (
                (a.agent?.name ?? <MissingAgent round={round} artistId={a.artistId} />)
              )}
            </td>
            {/* Hvem der sendte videre, er historik og står ved hover, så rækken forbliver én linje. Agentrettelserne
                står ved status, da de kun findes hos få artister. */}
            <td title={released(a)} className="whitespace-normal">
              {/* relative holder sr-only-teksten inde i tabellens rulleflade, så den ikke gør siden bredere */}
              <span className="relative flex flex-wrap items-center gap-x-3 gap-y-1">
                <ArtistState state={a.state} automatic={round.automatic} />
                {a.releasedAt && <span className="sr-only">{released(a)}</span>}
                {a.counts.corrections > 0 && (
                  <span className="text-muted normal-case">{plural(a.counts.corrections, 'agentrettelse', 'agentrettelser')}</span>
                )}
              </span>
            </td>
            <td>
              <CheckupDue artist={a} />
            </td>
          </ArtistRow>
        ))}
      </Table>
    </Section>
  );
}
