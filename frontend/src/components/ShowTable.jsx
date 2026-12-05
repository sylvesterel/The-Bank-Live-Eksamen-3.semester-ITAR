import { Link } from 'react-router';
import { dateText, weekday } from '../format.js';
import Table from './Table.jsx';

// Form og tekst, ikke kun farve. Ingen badge er rød, fordi en ændring venter på godkendelse og ikke er en fejl.
const badgeStyles = {
  new: { label: 'Ny', className: 'bg-mint' },
  changed: { label: 'Ændret', className: 'border border-ink' },
  missing: { label: 'Mangler', className: 'border border-dashed border-ink' },
  returned: { label: 'Tilbage', className: 'border border-ink' },
  cancelled: { label: 'Aflyst', className: 'border border-dashed border-muted text-muted' },
};

export function Badges({ show }) {
  const keys = show.state === 'cancelled' ? [...show.badges, 'cancelled'] : show.badges;
  return keys.map((key) => (
    <span key={key} className={`px-1.5 py-0.5 whitespace-nowrap ${badgeStyles[key].className}`}>
      {badgeStyles[key].label}
    </span>
  ));
}

export default function ShowTable({ label, shows }) {
  return (
    <Table label={label} headers={['Dag', 'Dato', 'Tid', 'Venue', 'By', 'Artist', 'Setup', 'Status']}>
      {shows.map((s) => (
        <tr key={s.id}>
          <td className="whitespace-nowrap">{weekday(s.startDate, s.endDate)}</td>
          <td className="whitespace-nowrap">{dateText(s.startDate, s.endDate)}</td>
          <td className="whitespace-nowrap">{s.timeText}</td>
          <td className="font-display text-lg font-semibold normal-case">
            <Link to={`/shows/${s.id}`} className="underline underline-offset-4 hover:bg-mint">
              {s.venue}
            </Link>
          </td>
          <td className="normal-case">{s.city}</td>
          <td className="normal-case">{s.artistName}</td>
          <td className="normal-case">{s.setupName}</td>
          <td>
            <div className="flex flex-wrap items-center gap-1.5">
              {s.systemoneStatus && <span className="normal-case">{s.systemoneStatus}</span>}
              <Badges show={s} />
            </div>
          </td>
        </tr>
      ))}
    </Table>
  );
}
