import { Fragment } from 'react';
import { Link, useNavigate } from 'react-router';
import { monthText, shortDate } from '../format.js';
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
    <span key={key} className={`px-1.5 py-0.5 text-label leading-none whitespace-nowrap uppercase ${badgeStyles[key].className}`}>
      {badgeStyles[key].label}
    </span>
  ));
}

// max-width virker ikke på selve td i en automatisk tabel, så teksten afkortes i en indre blok.
function Cell({ className, children }) {
  return (
    <td>
      <div className={`truncate ${className}`} title={children}>
        {children}
      </div>
    </td>
  );
}

const headers = ['Dato', 'Tid', 'Artist · setup', 'Venue', 'By', 'Status'];

export default function ShowTable({ label, shows }) {
  const navigate = useNavigate();
  const months = Map.groupBy(shows, (s) => s.startDate.slice(0, 7));

  return (
    <div className="border border-ink bg-paper px-3">
      <Table label={label} headers={headers}>
        {[...months].map(([month, rows]) => (
          <Fragment key={month}>
            <tr>
              <th colSpan={headers.length} scope="colgroup" className="border-b border-ink pt-2 pb-1 text-left text-label leading-none font-normal">
                {monthText(rows[0].startDate)} — {rows.length} {rows.length === 1 ? 'show' : 'shows'}
              </th>
            </tr>
            {rows.map((s) => (
              <tr key={s.id} onClick={() => navigate(`/shows/${s.id}`)} className="cursor-pointer normal-case hover:bg-soft">
                <td>
                  {/* Linket er til tastatur og skærmlæser; stopPropagation, så klikket ikke navigerer to gange. */}
                  <Link to={`/shows/${s.id}`} onClick={(event) => event.stopPropagation()} aria-label={`${shortDate(s.startDate, s.endDate)}, ${s.venue}`}>
                    {shortDate(s.startDate, s.endDate)}
                  </Link>
                </td>
                <Cell className="max-w-24">{s.timeText || '–'}</Cell>
                <Cell className="max-w-64">{[s.artistName, s.setupName].filter(Boolean).join(' · ')}</Cell>
                <Cell className="max-w-72 font-medium">{s.venue}</Cell>
                <Cell className="max-w-40">{s.city}</Cell>
                <td>
                  <div className="flex items-center gap-1.5">
                    {s.systemoneStatus && <span>{s.systemoneStatus}</span>}
                    <Badges show={s} />
                  </div>
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </Table>
    </div>
  );
}
