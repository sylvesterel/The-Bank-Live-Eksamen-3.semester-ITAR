import { Fragment } from 'react';
import { Link, useNavigate } from 'react-router';
import { monthText, shortDate } from '../format.js';
import { changeKinds } from '../showFields.js';
import Table from './Table.jsx';

// Form og tekst, ikke kun farve. Ingen badge er rød, fordi en ændring venter på godkendelse og ikke er en fejl.
const badgeStyles = {
  new: { label: changeKinds.new.badge, className: 'bg-mint' },
  changed: { label: changeKinds.changed.badge, className: 'border border-ink' },
  missing: { label: changeKinds.missing.badge, className: 'border border-dashed border-ink' },
  returned: { label: changeKinds.returned.badge, className: 'border border-ink' },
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

// Stille mærke for noget, der er valgt med vilje og ikke venter på nogen.
function Mark({ title, children }) {
  return (
    <span title={title} className="border border-dashed border-muted px-1.5 py-0.5 text-label leading-none whitespace-nowrap text-muted uppercase">
      {children}
    </span>
  );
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

const columns = ['Dato', 'Tid', 'Artist · setup', 'Venue', 'By', 'Status'];

// Hierarki: dato og venue identificerer showet og står stærkest, artisten er sekundær, og tid, by, setup og
// SystemOnes status er dæmpede opslagsværdier. Månedens streg står over gruppen, så måneden hører til sine shows.
// extra er en kolonne til sidst, der hører til listens sammenhæng ({ header, cell }), fx freelancerens svar, så
// samme shows ikke skal stå i to lister. Den kan være flere linjer høj, så rækken står da fra toppen.
export default function ShowTable({ label, shows, extra = null }) {
  const navigate = useNavigate();
  const months = Map.groupBy(shows, (s) => s.startDate.slice(0, 7));
  const headers = extra ? [...columns, extra.header] : columns;

  return (
    <div className={`border border-ink bg-paper px-3 ${extra ? '[&_td]:align-top' : ''}`}>
      <Table label={label} headers={headers}>
        {[...months].map(([month, rows], i) => (
          <Fragment key={month}>
            <tr>
              <th
                colSpan={headers.length}
                scope="colgroup"
                className={`pt-5 pb-1 text-left text-label leading-none font-normal ${i === 0 ? '' : 'border-t border-ink'}`}
              >
                <span className="font-medium">{monthText(rows[0].startDate)}</span>{' '}
                <span className="text-muted">· {rows.length} {rows.length === 1 ? 'show' : 'shows'}</span>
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
                <Cell className="max-w-24 text-muted">{s.timeText || '–'}</Cell>
                <td>
                  <div className="max-w-64 truncate" title={[s.artistName, s.setupName].filter(Boolean).join(' · ')}>
                    {s.artistName}
                    {s.setupName && <span className="text-muted"> · {s.setupName}</span>}
                  </div>
                </td>
                <Cell className="max-w-72 font-medium">{s.venue}</Cell>
                <Cell className="max-w-40 text-muted">{s.city}</Cell>
                <td>
                  <div className="flex items-center gap-1.5">
                    {s.systemoneStatus && <span className="text-muted">{s.systemoneStatus}</span>}
                    {/* Et show taget ud af runden får ikke sine ændringer gennemgået, så de står ikke som mærker. */}
                    <Badges show={s.sendExcludedAt ? { ...s, badges: [] } : s} />
                    {s.sendExcludedAt && <Mark title="Showet er taget ud af ugens runde">Sendes ikke ud</Mark>}
                    {s.freelancersEdited && <Mark title="Freelancerne er ændret manuelt på showet">Ændret manuelt</Mark>}
                  </div>
                </td>
                {extra && <td>{extra.cell(s)}</td>}
              </tr>
            ))}
          </Fragment>
        ))}
      </Table>
    </div>
  );
}
