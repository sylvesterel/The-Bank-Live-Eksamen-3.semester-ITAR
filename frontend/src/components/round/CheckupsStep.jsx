import { useState } from 'react';
import { Link } from 'react-router';
import { dueText } from '../../format.js';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';
import Section from '../Section.jsx';
import Table from '../Table.jsx';
import ArtistAction from './ArtistAction.jsx';
import ArtistState, { CheckupDue, MissingAgent } from './ArtistState.jsx';

// Trin 5: status per artist med agent og frist. Selve tjek-up'en laves af agenten på sin egen side.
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
      <Table label="Agenternes tjek-up" headers={['Artist', 'Agent', 'Status', 'Frist', 'Agentrettelser', '']}>
        {round.artists.map((a) => (
          <tr key={a.artistId}>
            <td className="normal-case">
              <Link to={`/opgaver/tjek-up/${a.artistId}`} className="font-medium underline-offset-4 hover:underline">
                {a.name}
              </Link>
            </td>
            <td className="normal-case">{a.agent?.name ?? <MissingAgent artistId={a.artistId} />}</td>
            <td>
              {/* Hvem der sendte videre, under status, så rækken ikke bliver bredere end rammen */}
              <span className="flex flex-col items-start gap-1">
                <ArtistState state={a.state} />
                {a.releasedAt && (
                  <span className="whitespace-normal text-muted normal-case">
                    Sendt videre{a.releasedBy && ` af ${a.releasedBy.name}`}, {dueText(a.releasedAt)}
                  </span>
                )}
              </span>
            </td>
            <td>
              <CheckupDue artist={a} />
            </td>
            <td>{a.counts.corrections || '–'}</td>
            <td className="text-right">
              <ArtistAction round={round} artist={a} onDone={done} onError={setError} />
            </td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}
