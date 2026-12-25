import { useState } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import { fieldGroups, showChangeText } from '../showFields.js';
import CorrectionForm from './CorrectionForm.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';

const Was = ({ children }) => <del className="text-muted">{children || '–'}</del>;
const Now = ({ children }) => <span className="font-medium">{children || '–'}</span>;

// Først hvad der er sket med showet, så man ved, hvad man skal kigge efter i felterne nedenunder.
function Summary({ show, open }) {
  const whole = show.changes.filter((c) => showChangeText[c.kind]).map((c) => showChangeText[c.kind]);
  const fields = show.changes.filter((c) => c.kind === 'changed').map((c) => c.label);
  const lines = [
    ...new Set(whole),
    fields.length > 0 && `Ændret i SystemOne: ${fields.join(', ')}`,
    open.length > 0 && `${plural(open.length, 'åben rettelse', 'åbne rettelser')}: ${open.map((c) => c.label).join(', ')}`,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-1 normal-case">
      {lines.length === 0 ? <p>Ingen ændringer i dette show.</p> : lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

// En rettelse står på showet, så snart den er gemt; SystemOne rettes bagefter. Først når en import flytter
// SystemOne til en tredje værdi, står rettelsen ikke længere på showet.
function Value({ current, change, correction }) {
  if (!change && !correction) return <span>{current || '–'}</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {change && (
        <span>
          <Was>{change.oldValue}</Was> → <Now>{change.newValue}</Now>
        </span>
      )}
      {correction && (
        <span>
          <span className="text-muted">SystemOne:</span> {correction.systemoneValue || '–'} →{' '}
          <span className="text-muted">Rettet:</span> <Now>{correction.correctedValue}</Now>
          {!correction.applied && <span className="block text-label text-muted uppercase">SystemOne har en anden værdi</span>}
        </span>
      )}
    </span>
  );
}

// Hele rækken er knappen, så målet er stort, og "Ret" læses med feltets navn (som GOV.UK's summary list).
// Ændrede og rettede felter har en sort kant i venstre side, så de kan findes uden at læse hvert felt.
function FieldRow({ field, show, change, correction, editing, saved, direct, readOnly, onEdit, onSave }) {
  const current = field.value(show) ?? change?.newValue;
  const marked = change || correction;
  if (editing) {
    return (
      <li className="flex flex-col gap-3 border-b border-soft py-3">
        {/* SystemOne-værdien står ved feltet, så man kan se, hvad man retter fra. */}
        <span className="text-muted normal-case">SystemOne: {(correction ? correction.systemoneValue : current) || '–'}</span>
        {direct && <span className="text-muted normal-case">Rettelsen skrives direkte i SystemOne, når du gemmer.</span>}
        <CorrectionForm
          field={field.key}
          label={field.label}
          defaultValue={(correction ? correction.correctedValue : current) ?? ''}
          onSave={(value) => onSave(field.key, value)}
          onCancel={() => onEdit(null)}
        />
      </li>
    );
  }
  const Row = readOnly ? 'div' : 'button';
  return (
    <li className={`border-b border-soft ${marked ? 'border-l-2 border-l-ink pl-2' : ''}`}>
      <Row
        {...(!readOnly && { type: 'button', onClick: () => onEdit(field.key) })}
        className={`group grid w-full grid-cols-[6.5rem_1fr_auto] items-baseline gap-3 py-2 text-left normal-case ${readOnly ? '' : 'cursor-pointer hover:bg-soft'}`}
      >
        <span className="text-label text-muted uppercase">{field.label}</span>
        <span className="min-w-0 break-words">
          {change && <span className="sr-only">Ændret: </span>}
          <Value current={current} change={change} correction={correction} />
        </span>
        <span className="flex items-baseline gap-2 text-label uppercase">
          {/* Kvitteringen øverst kan være rullet ud af syne, så det gemte felt markeres også her. */}
          {saved && <span className="bg-mint px-1.5">Gemt</span>}
          {/* Dæmpet, fordi den står ved hvert felt; den bliver sort ved rækken, man peger på. */}
          {!readOnly && (
            <span className="text-muted underline underline-offset-4 group-hover:text-ink group-focus-visible:text-ink">
              Ret<span className="sr-only"> {field.label}</span>
            </span>
          )}
        </span>
      </Row>
    </li>
  );
}

export default function CorrectionFields({ show, corrections, checkup, direct = false, readOnly = false, onSaved }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(null);
  const open = corrections.filter((c) => c.showId === show.id && !c.resolution);
  const changeOf = (key) => show.changes.find((c) => c.kind === 'changed' && c.field === key);

  async function save(field, value) {
    setError('');
    setNotice('');
    setSaved(null);
    try {
      await api(`/api/shows/${show.id}/corrections`, { method: 'POST', body: { field, value, checkup } });
    } catch (err) {
      setError(checkup && err.status === 409 ? 'Showet kan ikke længere rettes i tjek-up. Hent siden igen.' : err.message);
      return false;
    }
    setEditing(null);
    setSaved(field);
    setNotice(direct ? 'Rettelsen er skrevet til SystemOne.' : 'Rettelsen er gemt.');
    await onSaved?.();
    return true;
  }

  return (
    <>
      <Summary show={show} open={open} />
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      {fieldGroups.map((group) => (
        <section key={group.title} aria-label={group.title} className="flex flex-col">
          <h3 className="border-b border-ink pb-2 text-label text-muted">{group.title}</h3>
          <ul>
            {group.fields.map((field) => {
              const change = changeOf(field.key);
              const correction = open.find((c) => c.field === field.key);
              // Listen har ikke alle felter; et felt uden værdi vises kun, når det er ændret eller rettet.
              if (field.optional && !(field.optional in show) && !change && !correction) return null;
              return (
                <FieldRow
                  key={field.key}
                  field={field}
                  show={show}
                  change={change}
                  correction={correction}
                  editing={editing === field.key}
                  saved={saved === field.key}
                  direct={direct}
                  readOnly={readOnly}
                  onEdit={setEditing}
                  onSave={save}
                />
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
