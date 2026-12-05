import { dateText, feeText, weekday } from '../format.js';
import Button from './Button.jsx';
import { Badges } from './ShowTable.jsx';
import Table from './Table.jsx';

const joined = (...parts) => parts.filter(Boolean).join(' – ');

// keys er de felter, hvis ændringer vises i kolonnen. Felter uden egen kolonne (breakeven, valuta,
// synlighed) hører til den nærmeste, så ingen ændring er usynlig for den, der godkender.
const columns = [
  { header: 'Dag', keys: [], value: (s) => weekday(s.startDate, s.endDate) },
  { header: 'Dato', keys: ['start_date', 'end_date'], value: (s) => dateText(s.startDate, s.endDate) },
  { header: 'Tid', keys: ['time_text'], value: (s) => s.timeText },
  { header: 'Venue', keys: ['venue'], value: (s) => s.venue },
  { header: 'By', keys: ['city'], value: (s) => s.city },
  { header: 'Setup', keys: ['setup', 'set_length', 'setup_text'], value: (s) => joined(s.setLength, s.setupText) },
  { header: 'Noter', keys: ['notes', 'stage'], value: (s) => joined(s.notes, s.stage) },
  { header: 'Status', keys: ['systemone_status', 'visibility'], value: (s) => s.systemoneStatus, badges: true },
  { header: 'Honorar', keys: ['fee', 'breakeven', 'currency'], value: (s) => feeText(s.fee) },
];

function Cell({ show, column }) {
  const changed = show.changes.filter((c) => c.kind === 'changed' && column.keys.includes(c.field));
  const value = column.value(show);
  return (
    <td className="normal-case">
      <div className="flex flex-wrap items-center gap-1.5">
        {changed.length > 0 ? <mark className="bg-mint px-1 text-ink">{value || '–'}</mark> : value}
        {column.badges && <Badges show={show} />}
      </div>
      {changed.map((c) => (
        <span key={c.id} className="block text-[11px] text-muted">
          {c.label} før: <del>{c.oldValue ?? '–'}</del>
        </span>
      ))}
    </td>
  );
}

// shows er én artists shows med de ændringer, der skal godkendes i denne visning.
export default function TourplanTable({ label, shows, onApprove }) {
  return (
    <Table label={label} headers={[...columns.map((c) => c.header), 'Handling']}>
      {shows.map((show) => (
        <tr key={show.id}>
          {columns.map((column) => (
            <Cell key={column.header} show={show} column={column} />
          ))}
          <td>
            <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => onApprove([show.id])}>
              Godkend show
            </Button>
          </td>
        </tr>
      ))}
    </Table>
  );
}
