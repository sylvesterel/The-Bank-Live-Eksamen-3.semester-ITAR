import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { dateText, feeText, weekday } from '../format.js';
import Button from './Button.jsx';
import CorrectionForm from './CorrectionForm.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';

const dmy = (date) => date?.split('-').reverse().join('.');
// Som SystemOne skriver beløb, så teksten kan gemmes uændret igen; 0 er et beløb, null er tomt.
const amount = (value) => (value == null ? '' : Number(value) === 0 ? '0' : feeText(value));

// optional er felter, som kun showdetaljen har; listen (tourplanen) har dem ikke.
const fields = [
  { key: 'start_date', label: 'Startdato', value: (s) => dmy(s.startDate) },
  { key: 'end_date', label: 'Slutdato', value: (s) => dmy(s.endDate) },
  { key: 'time_text', label: 'Tidspunkt', value: (s) => s.timeText },
  { key: 'venue', label: 'Venue', value: (s) => s.venue },
  { key: 'city', label: 'By', value: (s) => s.city },
  { key: 'setup', label: 'Artist og setup', value: (s) => s.systemoneName },
  { key: 'set_length', label: 'Setlængde', value: (s) => s.setLength },
  { key: 'setup_text', label: 'Setup', value: (s) => s.setupText },
  { key: 'notes', label: 'Noter', value: (s) => s.notes },
  { key: 'stage', label: 'Scene', value: (s) => s.stage },
  { key: 'systemone_status', label: 'Status', value: (s) => s.systemoneStatus },
  { key: 'fee', label: 'Honorar', value: (s) => amount(s.fee) },
  { key: 'breakeven', label: 'Breakeven', value: (s) => amount(s.breakeven), optional: 'breakeven' },
  { key: 'currency', label: 'Valuta', value: (s) => s.currency, optional: 'currency' },
  { key: 'visibility', label: 'Synlighed', value: (s) => s.visibility, optional: 'visibility' },
];

function title(show) {
  const day = weekday(show.startDate, show.endDate);
  const date = dateText(show.startDate, show.endDate);
  return [day === 'Flere dage' ? date : `${day.slice(0, 3)} ${date}`, show.venue].filter(Boolean).join(' · ');
}

// En agentrettelse står allerede på showet; en koordinatorrettelse gælder først, når den er rettet i SystemOne.
function FieldRow({ field, show, correction, editing, onEdit, onSave }) {
  const current = field.value(show);
  return (
    <div className="grid grid-cols-[6rem_1fr_1.4fr] gap-3 border-b border-soft py-2 normal-case">
      <span className="text-label text-muted uppercase">{field.label}</span>
      <span className="break-words">{(correction ? correction.systemoneValue : current) || '–'}</span>
      {editing ? (
        <CorrectionForm
          label={field.label}
          defaultValue={(correction ? correction.correctedValue : current) ?? ''}
          onSave={(value) => onSave(field.key, value)}
          onCancel={() => onEdit(null)}
        />
      ) : (
        <span className="flex flex-wrap items-baseline justify-between gap-2 break-words">
          <span>
            {correction ? <span className="font-medium">{correction.correctedValue || '–'}</span> : '–'}
            {correction && (
              <span className="block text-muted">
                {correction.applied ? 'Agentrettelse, afventer SystemOne' : 'Afventer SystemOne'}
              </span>
            )}
          </span>
          <button type="button" className="cursor-pointer uppercase underline underline-offset-4 hover:bg-mint" onClick={() => onEdit(field.key)}>
            Ret<span className="sr-only"> {field.label}</span>
          </button>
        </span>
      )}
    </div>
  );
}

function PanelBody({ show, corrections, checkup, onSaved }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const open = corrections.filter((c) => c.showId === show.id && !c.resolution);

  async function save(field, value) {
    setError('');
    setNotice('');
    try {
      await api(`/api/shows/${show.id}/corrections`, { method: 'POST', body: { field, value, checkup } });
    } catch (err) {
      setError(checkup && err.status === 409 ? 'Showet er ikke længere i et åbent tjek-up. Hent siden igen.' : err.message);
      return false;
    }
    setEditing(null);
    setNotice(checkup ? 'Rettelsen er gemt og står på showet.' : 'Rettelsen er gemt og afventer SystemOne.');
    await onSaved?.();
    return true;
  }

  return (
    <>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <div className="grid grid-cols-[6rem_1fr_1.4fr] gap-3 border-b border-ink pb-2 text-label text-muted">
        <span>Felt</span>
        <span>SystemOne</span>
        <span>Rettelse</span>
      </div>
      <div>
        {fields
          .filter((f) => !f.optional || f.optional in show)
          .map((field) => (
            <FieldRow
              key={field.key}
              field={field}
              show={show}
              correction={open.find((c) => c.field === field.key)}
              editing={editing === field.key}
              onEdit={setEditing}
              onSave={save}
            />
          ))}
      </div>
    </>
  );
}

// Showet før eller efter id i listen; ved enderne bliver det stående.
export function neighbour(shows, id, delta) {
  const i = shows.findIndex((s) => s.id === id);
  return shows[Math.min(Math.max(i + delta, 0), shows.length - 1)]?.id ?? id;
}

// Ikke-modalt (show(), ikke showModal()), så listen bagved stadig kan bruges, mens et show rettes.
// onMove(-1|1) skifter show; uden onMove vises pilene ikke. onSaved henter listen igen.
export default function CorrectionPanel({ show, corrections = [], checkup = false, onClose, onMove, onSaved }) {
  const ref = useRef(null);
  const returnFocus = useRef(null);
  const open = Boolean(show);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.contains(document.activeElement)) returnFocus.current = document.activeElement;
    if (open && !dialog.open) dialog.show();
    if (!open && dialog.open) dialog.close();
  }, [open, show?.id]);

  // Et ikke-modalt <dialog> lukker ikke selv på Escape, så tasterne lyttes på hele siden.
  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') onClose();
      else if (onMove && ['ArrowUp', 'ArrowDown'].includes(event.key) && !event.target.closest('input, textarea, select')) {
        event.preventDefault();
        onMove(event.key === 'ArrowUp' ? -1 : 1);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, onMove]);

  return (
    <dialog
      ref={ref}
      aria-label={show ? `Ret ${title(show)}` : 'Ret show'}
      onClose={() => {
        returnFocus.current?.focus?.();
        onClose();
      }}
      className="fixed inset-y-0 right-0 left-auto z-10 m-0 h-full max-h-none w-full max-w-md overflow-y-auto border-0 border-l border-ink bg-paper p-7 text-ink"
    >
      {show && (
        <div className="flex flex-col gap-5">
          <header className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1 normal-case">
              <h2 className="font-display text-2xl leading-tight font-semibold tracking-[-.03em]">{title(show)}</h2>
              <span className="text-muted">{[show.artistName, show.setupName].filter(Boolean).join(' – ')}</span>
            </div>
            <div className="flex gap-2">
              {onMove && (
                <>
                  <Button variant="ghost" size="sm" aria-label="Forrige show" onClick={() => onMove(-1)}>
                    ↑
                  </Button>
                  <Button variant="ghost" size="sm" aria-label="Næste show" onClick={() => onMove(1)}>
                    ↓
                  </Button>
                </>
              )}
              <Button variant="ghost" size="sm" onClick={onClose}>
                Luk
              </Button>
            </div>
          </header>
          <PanelBody key={show.id} show={show} corrections={corrections} checkup={checkup} onSaved={onSaved} />
        </div>
      )}
    </dialog>
  );
}
