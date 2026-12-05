import { useId, useState } from 'react';
import Button from './Button.jsx';

// Browserens filknap siger "Choose File" på engelsk. Inputtet skjules kun visuelt, så det stadig kan nås med
// tastaturet, og knappen viser dets fokusring.
export default function FileField({ label, className = '', ...inputProps }) {
  const id = useId();
  const [fileName, setFileName] = useState('');
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-label tracking-wider text-muted">
        {label}
      </label>
      <div className="flex items-center gap-3 border-b border-ink py-1.5">
        <input
          {...inputProps}
          id={id}
          type="file"
          className="peer sr-only"
          onChange={(event) => setFileName(event.target.files[0]?.name ?? '')}
        />
        <Button
          as="label"
          htmlFor={id}
          variant="ghost"
          size="sm"
          className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
        >
          Vælg fil
        </Button>
        <span className={`truncate normal-case ${fileName ? '' : 'text-muted'}`}>{fileName || 'Ingen fil valgt'}</span>
      </div>
    </div>
  );
}
