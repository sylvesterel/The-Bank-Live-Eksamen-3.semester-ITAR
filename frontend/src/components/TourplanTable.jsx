import { useState } from 'react';
import { dateText, feeText, weekday } from '../format.js';
import Button from './Button.jsx';
import { Badges } from './ShowTable.jsx';
import Table from './Table.jsx';

const joined = (...parts) => parts.filter(Boolean).join(' – ');
const dmy = (date) => date.split('-').reverse().join('.');

// keys er de felter, hvis ændringer og rettelser vises i kolonnen. Felter uden egen kolonne (breakeven,
// valuta, synlighed) hører til den nærmeste, så ingen ændring er usynlig for den, der godkender.
// edit er de felter, der kan rettes her; listen har ikke breakeven, valuta og synlighed.
const columns = [
  { header: 'Dag', keys: [], edit: [], value: (s) => weekday(s.startDate, s.endDate) },
  {
    header: 'Dato',
    keys: ['start_date', 'end_date'],
    edit: [
      { key: 'start_date', label: 'Startdato', raw: (s) => dmy(s.startDate) },
      { key: 'end_date', label: 'Slutdato', raw: (s) => dmy(s.endDate) },
    ],
    value: (s) => dateText(s.startDate, s.endDate),
  },
  { header: 'Tid', keys: ['time_text'], edit: [{ key: 'time_text', label: 'Tidspunkt', raw: (s) => s.timeText }], value: (s) => s.timeText },
  { header: 'Venue', keys: ['venue'], edit: [{ key: 'venue', label: 'Venue', raw: (s) => s.venue }], value: (s) => s.venue },
  { header: 'By', keys: ['city'], edit: [{ key: 'city', label: 'By', raw: (s) => s.city }], value: (s) => s.city },
  {
    header: 'Setup',
    keys: ['setup', 'set_length', 'setup_text'],
    edit: [
      { key: 'setup', label: 'Artist og setup', raw: (s) => s.systemoneName },
      { key: 'set_length', label: 'Setlængde', raw: (s) => s.setLength },
      { key: 'setup_text', label: 'Setup-tekst', raw: (s) => s.setupText },
    ],
    value: (s) => joined(s.setLength, s.setupText),
  },
  {
    header: 'Noter',
    keys: ['notes', 'stage'],
    edit: [
      { key: 'notes', label: 'Noter', raw: (s) => s.notes },
      { key: 'stage', label: 'Scene', raw: (s) => s.stage },
    ],
    value: (s) => joined(s.notes, s.stage),
  },
  {
    header: 'Status',
    keys: ['systemone_status', 'visibility'],
    edit: [{ key: 'systemone_status', label: 'Status', raw: (s) => s.systemoneStatus }],
    value: (s) => s.systemoneStatus,
    badges: true,
  },
  { header: 'Honorar', keys: ['fee', 'breakeven', 'currency'], edit: [{ key: 'fee', label: 'Honorar', raw: (s) => s.fee }], value: (s) => feeText(s.fee) },
];

// En åben koordinatorrettelse er det, feltet skal være, så den er udgangspunktet for næste rettelse.
function EditInput({ show, field, correction, onCorrect }) {
  const current = correction?.correctedValue ?? field.raw(show) ?? '';

  function save(event) {
    const value = event.target.value.trim();
    // Tom betyder fortryd, som ved relationen på artistsiden.
    if (!value) event.target.value = current;
    else if (value !== current) onCorrect(show.id, field.key, value);
  }

  return (
    <label className="flex flex-col text-[11px] text-muted">
      {field.label}
      <input
        key={current}
        defaultValue={current}
        maxLength={2000}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className="min-w-28 border-0 border-b border-ink bg-transparent py-1 text-[13px] text-ink"
      />
    </label>
  );
}

// En agentrettelse står allerede på showet; en koordinatorrettelse gælder først, når den er rettet i SystemOne.
function CorrectionNote({ correction: c }) {
  return (
    <span className="block text-[11px] text-muted">
      {c.applied ? (
        <>
          {c.label}: agentrettelse, afventer SystemOne (SystemOne: {c.systemoneValue ?? '–'})
        </>
      ) : (
        <>
          {c.label} rettes til <strong className="text-ink">{c.correctedValue}</strong>, afventer SystemOne
        </>
      )}
    </span>
  );
}

function Cell({ show, column, corrections, editing, onCorrect }) {
  const changed = show.changes.filter((c) => c.kind === 'changed' && column.keys.includes(c.field));
  const fixes = corrections.filter((c) => column.keys.includes(c.field));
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
      {fixes.map((c) => (
        <CorrectionNote key={c.id} correction={c} />
      ))}
      {editing &&
        column.edit.map((field) => (
          <EditInput
            key={field.key}
            show={show}
            field={field}
            correction={fixes.find((c) => c.field === field.key && !c.applied)}
            onCorrect={onCorrect}
          />
        ))}
    </td>
  );
}

// shows er én artists shows med de ændringer, der skal godkendes i denne visning.
// corrections er de åbne rettelser; hver række viser sine egne.
export default function TourplanTable({ label, shows, corrections, onApprove, onCorrect }) {
  const [editing, setEditing] = useState(null);

  return (
    <Table label={label} headers={[...columns.map((c) => c.header), 'Handling']}>
      {shows.map((show) => {
        const own = corrections.filter((c) => c.showId === show.id);
        const isEditing = editing === show.id;
        return (
          <tr key={show.id}>
            {columns.map((column) => (
              <Cell key={column.header} show={show} column={column} corrections={own} editing={isEditing} onCorrect={onCorrect} />
            ))}
            <td>
              <div className="flex flex-col gap-2">
                <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => onApprove([show.id])}>
                  Godkend show
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={isEditing}
                  className="whitespace-nowrap"
                  onClick={() => setEditing(isEditing ? null : show.id)}
                >
                  {isEditing ? 'Luk rettelse' : 'Ret felter'}
                </Button>
              </div>
            </td>
          </tr>
        );
      })}
    </Table>
  );
}
