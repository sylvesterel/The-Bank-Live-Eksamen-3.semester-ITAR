import { useState } from 'react';
import Button from './Button.jsx';
import Field from './Field.jsx';
import SetupSelect from './SetupSelect.jsx';

// Ét felt ad gangen, forudfyldt med den nuværende værdi. onSave giver true, når værdien er gemt; ellers bliver
// formularen stående med fejlen.
export default function CorrectionForm({ field, label, defaultValue, onSave, onCancel }) {
  const [value, setValue] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  // Uændret er ikke en rettelse, så der kan ikke oprettes en tom opgave til koordinatoren.
  const unchanged = value.trim() === defaultValue;

  async function submit(event) {
    event.preventDefault();
    if (unchanged || busy) return;
    // Et dobbeltklik må ikke skrive rettelsen to gange
    setBusy(true);
    if (!(await onSave(value.trim()))) setBusy(false);
  }

  // Escape fortryder feltet; panelet lukker kun, når intet felt er åbent.
  function onKeyDown(event) {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onCancel();
  }

  const control = { label: `Ret ${label} til`, value, onKeyDown };
  return (
    <form data-editing onSubmit={submit} className="flex flex-col gap-3">
      {field === 'setup' ? (
        <SetupSelect {...control} onChange={setValue} />
      ) : (
        <Field {...control} name="value" maxLength={2000} autoFocus onChange={(event) => setValue(event.target.value)} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={unchanged}>
          Gem <span aria-hidden="true">→</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Annullér
        </Button>
        {unchanged && <span className="text-muted normal-case">Ændr værdien for at gemme.</span>}
      </div>
    </form>
  );
}
