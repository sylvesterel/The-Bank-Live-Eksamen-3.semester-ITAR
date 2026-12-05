import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import { dueText } from '../../format.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import Notice from '../Notice.jsx';
import Section from '../Section.jsx';
import Table from '../Table.jsx';
import ArtistState, { CheckupDue, MissingAgent } from './ArtistState.jsx';

// Trin 5: status per artist med agent og frist. Selve tjek-up'en laves af agenten på sin egen side.
// En tjekket artist kan sendes videre med det samme, så én agent, der ikke svarer, ikke holder de andre.
export default function CheckupsStep({ round, onChanged }) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const open = round.outcome === null;

  async function release(artist) {
    setError('');
    setNotice('');
    try {
      await api(`/api/rounds/${round.id}/artists/${artist.artistId}/release`, { method: 'POST' });
    } catch (err) {
      setError(err.message);
      return;
    }
    setNotice(`${artist.name} er sendt videre.`);
    onChanged();
  }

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
              <ArtistState state={a.state} />
              {a.releasedAt && (
                <span className="ml-2 text-muted normal-case">
                  {a.releasedBy && `${a.releasedBy.name}, `}
                  {dueText(a.releasedAt)}
                </span>
              )}
            </td>
            <td>
              <CheckupDue artist={a} />
            </td>
            <td>{a.counts.corrections || '–'}</td>
            <td className="text-right">
              {open && a.state === 'checked' && (
                <Button variant="ghost" size="sm" onClick={() => release(a)}>
                  Send videre <span aria-hidden="true">→</span>
                </Button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}
