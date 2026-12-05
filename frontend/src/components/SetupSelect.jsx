import useList from '../useList.js';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';

// Artist og setup vælges blandt de setups, der findes, så rettelsen altid peger på et rigtigt setup og dermed på de
// rigtige freelancere. Værdien er SystemOne-navnet, som en import også skriver det.
export default function SetupSelect({ label, value, onChange, onKeyDown }) {
  const { list: artists, error } = useList('/api/artists');
  const known = artists?.some((a) => a.setups.some((s) => s.systemoneName === value));

  return (
    <div className="flex flex-col gap-2">
      <Field
        as="select"
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        disabled={!artists}
        autoFocus
      >
        {/* Showets nuværende værdi kan være et setup, der ikke længere findes; den skal stadig kunne ses. */}
        {!known && <option value={value}>{artists ? value || 'Vælg setup' : 'Henter setups …'}</option>}
        {artists
          ?.filter((a) => a.setups.length > 0)
          .map((a) => (
            <optgroup key={a.id} label={a.name}>
              {a.setups.map((s) => (
                <option key={s.id} value={s.systemoneName}>
                  {a.name} – {s.name}
                </option>
              ))}
            </optgroup>
          ))}
      </Field>
      <ErrorText>{error}</ErrorText>
      <p className="max-w-prose leading-relaxed text-muted normal-case">
        Showets freelancere skifter til det valgte setups, når rettelsen står på showet.
      </p>
    </div>
  );
}
