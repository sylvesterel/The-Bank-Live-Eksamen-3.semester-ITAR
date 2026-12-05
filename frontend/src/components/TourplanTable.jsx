import { dateText, feeText, weekday } from '../format.js';
import { Badges } from './ShowTable.jsx';
import Table from './Table.jsx';

const joined = (...parts) => parts.filter(Boolean).join(' – ');

// keys er de felter, hvis ændringer og rettelser vises i kolonnen. Felter uden egen kolonne (breakeven,
// valuta, synlighed) hører til den nærmeste, så ingen ændring er usynlig for den, der godkender.
// width afkorter cellen, så en række altid er én linje; hele teksten står i title.
const columns = [
  { header: 'Dag', keys: [], value: (s) => weekday(s.startDate, s.endDate) },
  { header: 'Dato', keys: ['start_date', 'end_date'], value: (s) => dateText(s.startDate, s.endDate) },
  { header: 'Tid', keys: ['time_text'], value: (s) => s.timeText, width: 'max-w-24' },
  { header: 'Venue', keys: ['venue'], value: (s) => s.venue, width: 'max-w-40', strong: true },
  { header: 'By', keys: ['city'], value: (s) => s.city, width: 'max-w-28' },
  { header: 'Setup', keys: ['setup', 'set_length', 'setup_text'], value: (s) => joined(s.setLength, s.setupText), width: 'max-w-32' },
  { header: 'Noter', keys: ['notes', 'stage'], value: (s) => joined(s.notes, s.stage), width: 'max-w-32' },
  { header: 'Status', keys: ['systemone_status', 'visibility'], value: (s) => s.systemoneStatus, badges: true },
  { header: 'Honorar', keys: ['fee', 'breakeven', 'currency'], value: (s) => feeText(s.fee) },
];

function Cell({ show, column, corrections }) {
  const changed = show.changes.filter((c) => c.kind === 'changed' && column.keys.includes(c.field));
  const fixes = corrections.filter((c) => column.keys.includes(c.field));
  const value = column.value(show);
  // Kolonneoverskriften navngiver feltet, medmindre kolonnen samler flere.
  const label = (c) => (column.keys.length > 1 ? `${c.label}: ` : '');
  return (
    <td className="normal-case">
      <div className={`flex flex-col ${column.width ?? ''}`}>
        <span className="flex items-center gap-1.5">
          <span className={`truncate ${column.strong ? 'font-medium' : ''}`} title={value || undefined}>
            {value}
          </span>
          {column.badges && <Badges show={show} />}
        </span>
        {changed.map((c) => (
          <span key={c.id} className="truncate text-label" title={`${c.label}: ${c.oldValue || '–'} → ${c.newValue || '–'}`}>
            {label(c)}
            <del className="text-muted">{c.oldValue || '–'}</del> → <span className="font-medium">{c.newValue || '–'}</span>
          </span>
        ))}
        {/* En agentrettelse står allerede på showet; en koordinatorrettelse gælder først, når den er rettet i SystemOne. */}
        {fixes.map((c) => (
          <span key={c.id} className="truncate text-label text-muted" title={`${c.label}: ${c.correctedValue || '–'}`}>
            {label(c)}
            {c.applied ? 'agentrettelse' : `rettes til ${c.correctedValue || '–'}`}, afventer SystemOne
          </span>
        ))}
      </div>
    </td>
  );
}

// ↑/↓ flytter fokus til naborækkens knap. Er panelet åbent, flytter det selv valget med samme taster, så de følges ad.
function moveFocus(event) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  const row = event.currentTarget.closest('tr');
  const next = event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
  next?.querySelector('button')?.focus();
}

// Ingen knapper i rækkerne: et klik på rækken (eller Enter på dagen) vælger showet, og det rettes i panelet.
export default function TourplanTable({ label, shows, corrections, selectedId, onSelect }) {
  return (
    <Table label={label} headers={columns.map((c) => c.header)} wide>
      {shows.map((show) => {
        const own = corrections.filter((c) => c.showId === show.id);
        const [first, ...rest] = columns;
        return (
          <tr
            key={show.id}
            aria-current={selectedId === show.id ? 'true' : undefined}
            onClick={() => onSelect(show)}
            className={`cursor-pointer ${selectedId === show.id ? 'bg-mint' : 'hover:bg-soft'}`}
          >
            <td className="normal-case">
              <button
                type="button"
                aria-label={`Ret show ${dateText(show.startDate, show.endDate)} ${show.venue ?? ''}`}
                aria-keyshortcuts="ArrowUp ArrowDown Enter"
                onKeyDown={moveFocus}
                className="cursor-pointer text-left"
              >
                {first.value(show)}
              </button>
            </td>
            {rest.map((column) => (
              <Cell key={column.header} show={show} column={column} corrections={own} />
            ))}
          </tr>
        );
      })}
    </Table>
  );
}
