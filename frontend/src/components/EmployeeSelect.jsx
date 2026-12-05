import useList from '../useList.js';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';

// Valg af en aktiv medarbejder (agent eller koordinator). value er id'et eller null; onChange får det samme.
export default function EmployeeSelect({ label, empty, value, onChange }) {
  const { list: options, error } = useList('/api/employee-options');
  if (!options) return error ? <ErrorText>{error}</ErrorText> : <p className="text-muted normal-case">Henter medarbejdere …</p>;

  return (
    <Field
      as="select"
      label={label}
      // Uncontrolled, så valget står, mens det gemmes; key genskaber det med serverens værdi bagefter.
      key={value ?? ''}
      defaultValue={value ?? ''}
      onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      className="max-w-sm"
    >
      <option value="">{empty}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Field>
  );
}
