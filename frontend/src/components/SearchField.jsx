import { useEffect, useId, useState } from 'react';

// Søgning, der først spørger serveren, når man holder en pause i skrivningen, så hvert tastetryk ikke er en forespørgsel.
// value er filteret i URL'en; feltet følger med, når det ændres udefra (fx tilbage i browseren).
export default function SearchField({ label, value, onChange, placeholder, className = '' }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  // Kun en ændring udefra overskriver feltet, så et mellemrum, man er i gang med at skrive, ikke forsvinder
  if (value !== shown) {
    setShown(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => {
    const wanted = text.trim();
    if (wanted === value) return undefined;
    const timer = setTimeout(() => onChange(wanted), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-label tracking-wider text-muted">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={text}
        placeholder={placeholder}
        maxLength={100}
        onChange={(event) => setText(event.target.value)}
        className="border-0 border-b border-ink bg-transparent py-2.5 text-lead"
      />
    </div>
  );
}
