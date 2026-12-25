import { Link } from 'react-router';
import useList from '../useList.js';
import { quietLink } from './Button.jsx';
import { weekText } from './RoundPipeline.jsx';
import Table, { LinkRow } from './Table.jsx';

// Agentens godkendte tjek-ups kan stadig rettes, indtil koordinatoren sender artisten videre (trin 5).
export default function ApprovedByMe({ me }) {
  const { list: data } = useList('/api/rounds/current');
  const rows = data
    ? [data.active, ...data.followUp]
        .filter(Boolean)
        .flatMap((round) => round.artists.filter((a) => a.state === 'checked' && a.agent?.id === me.id).map((artist) => ({ round, artist })))
    : [];
  if (rows.length === 0) return null;
  return (
    <Table label="Godkendt af mig" headers={['Godkendt af mig', 'Runde', '']} framed>
      {rows.map(({ round, artist: a }) => (
        <LinkRow key={`${round.id}-${a.artistId}`} to={`/opgaver/tjek-up/${a.artistId}`}>
          <td className="normal-case">
            <span className="font-medium">{a.name}</span>
          </td>
          <td className="normal-case">{weekText(round)}</td>
          <td className="text-right">
            <Link to={`/opgaver/tjek-up/${a.artistId}`} aria-label={`Ret tjek-up for ${a.name}`} className={quietLink}>
              Ret <span aria-hidden="true">→</span>
            </Link>
          </td>
        </LinkRow>
      ))}
    </Table>
  );
}
