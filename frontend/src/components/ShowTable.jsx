import { Link, useNavigate } from 'react-router';
import { monthText, shortDate } from '../format.js';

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
    <span key={key} className={`px-1.5 py-0.5 text-[11px] leading-none whitespace-nowrap ${badgeStyles[key].className}`}>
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

// Egen tabel i stedet for Table, fordi månedsgrupperne kræver flere tbody, og fordi overflow skal være
// synlig på desktop, ellers holder position: sticky kun inde i tabellen og ikke mod vinduet.
export default function ShowTable({ label, shows }) {
  const navigate = useNavigate();
  const months = Map.groupBy(shows, (s) => s.startDate.slice(0, 7));

  return (
    <div className="overflow-x-auto border border-ink bg-paper lg:overflow-visible">
      <table className="w-full border-separate border-spacing-0 [&_td]:border-b [&_td]:border-soft [&_td]:px-3 [&_td]:py-2 [&_td]:whitespace-nowrap [&_td]:normal-case">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="sticky top-0 z-10 border-b border-ink bg-paper px-3 py-2 text-left text-[11px] font-normal whitespace-nowrap text-muted"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        {[...months].map(([month, rows]) => (
          <tbody key={month}>
            <tr>
              <th colSpan={headers.length} scope="colgroup" className="border-b border-ink px-3 pt-2 pb-1 text-left text-[11px] leading-none font-normal">
                {monthText(rows[0].startDate)} — {rows.length} {rows.length === 1 ? 'show' : 'shows'}
              </th>
            </tr>
            {rows.map((s) => (
              <tr key={s.id} onClick={() => navigate(`/shows/${s.id}`)} className="cursor-pointer hover:bg-soft">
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
                    {s.systemoneStatus && <span className="normal-case">{s.systemoneStatus}</span>}
                    <Badges show={s} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
