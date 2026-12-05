import { Link } from 'react-router';
import { dueText } from '../../format.js';
import Table from '../Table.jsx';
import ArtistState from './ArtistState.jsx';

// Trin 5: status per artist med agent og frist. Selve tjek-up'en laves af agenten på sin egen side.
export default function CheckupsStep({ round }) {
  if (round.artists.length === 0) {
    return <p className="max-w-prose leading-relaxed text-muted normal-case">Ingen artister blev sendt til agenterne i runden.</p>;
  }
  return (
    <section className="border border-ink bg-paper p-7">
      <Table label="Agenternes tjek-up" headers={['Artist', 'Agent', 'Status', 'Frist']}>
        {round.artists.map((a) => (
          <tr key={a.artistId}>
            <td className="normal-case">
              <Link to={`/opgaver/tjek-up/${a.artistId}`} className="font-medium underline-offset-4 hover:underline">
                {a.name}
              </Link>
            </td>
            <td className="normal-case">
              {a.agent?.name ?? <span className="border border-dashed border-ink px-1.5 py-0.5 text-label uppercase">Ingen agent</span>}
            </td>
            <td>
              <ArtistState state={a.state} />
            </td>
            <td>
              {a.checkupDueAt &&
                // Kun en overskredet frist kræver handling og får derfor alert-farven.
                (a.checkupOverdue && a.state !== 'checked' ? (
                  <span className="bg-alert px-1.5 py-0.5 text-ink">Overskredet · {dueText(a.checkupDueAt)}</span>
                ) : (
                  dueText(a.checkupDueAt)
                ))}
            </td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
