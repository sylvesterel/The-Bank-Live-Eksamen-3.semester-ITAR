import { periodOptions } from '../periods.js';
import Field from './Field.jsx';

// Vælger et år eller en sæson som fra og til; selve filtret er fra og til i URL'en. Datoer, der ikke er en periode
// (sat i "Fra" og "Til" i svar-matrixen), står som "Egne datoer", så valget aldrig lyver om filtret.
export default function PeriodSelect({ from = '', to = '', onChange, className = '' }) {
  const options = periodOptions();
  const value = options.find((p) => p.from === from && p.to === to)?.label ?? (from || to ? 'custom' : '');

  function choose(label) {
    const period = options.find((p) => p.label === label);
    onChange({ from: period?.from ?? '', to: period?.to ?? '' });
  }

  return (
    <Field label="Periode" as="select" value={value} onChange={(event) => choose(event.target.value)} className={className}>
      <option value="">Alle</option>
      {value === 'custom' && (
        <option value="custom" disabled>
          Egne datoer
        </option>
      )}
      {options.map((p) => (
        <option key={p.label} value={p.label}>
          {p.label}
        </option>
      ))}
    </Field>
  );
}
