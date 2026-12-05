import { useState } from 'react';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import { dateText, feeText, weekday } from '../format.js';

// Row og ShowRef har samme felter, så én linje beskriver både en række i filen og et eksisterende show.
const show = (s) =>
  [
    `${weekday(s.startDate, s.endDate)} ${dateText(s.startDate, s.endDate)}`,
    s.timeText,
    `${s.venue}, ${s.city}`,
    s.systemoneName,
    feeText(s.fee),
  ]
    .filter(Boolean)
    .join(' · ');
const fieldChange = (f) => `${f.label}: ${f.from ?? '–'} → ${f.to ?? '–'}`;

// Samme nøgler som summary og changes i API'et, så tal og lister deler overskrifter.
const kinds = [
  { key: 'new', label: 'Nye shows', line: (r) => `Række ${r.row}: ${show(r)}` },
  {
    key: 'changed',
    label: 'Ændrede shows',
    line: (c) => `Række ${c.row}: ${show(c.show)} — ${c.fields.map(fieldChange).join(' · ')}`,
  },
  { key: 'missing', label: 'Mangler i SystemOne', line: show },
  { key: 'returned', label: 'Tilbage i SystemOne', line: (r) => `Række ${r.row}: ${show(r.show)}` },
  { key: 'possible', label: 'Mulige match' },
  { key: 'newSetups', label: 'Nye setups', line: (name) => name },
];

function Summary({ summary }) {
  return (
    <dl className="grid grid-cols-2 gap-px border border-soft bg-soft md:grid-cols-3 xl:grid-cols-6">
      {kinds.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1 bg-paper p-4">
          <dt className="text-[11px] text-muted">{label}</dt>
          <dd className="font-display text-3xl font-semibold">{summary[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

function PossibleMatches({ possible, choices, onChoose }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-[11px] text-muted">Mulige match – vælg det eksisterende show eller nyt show</h3>
      {possible.map((p) => (
        <Field
          key={p.row}
          as="select"
          label={`Række ${p.row}: ${show(p)}`}
          value={choices[p.row] ?? ''}
          onChange={(event) => onChoose(p.row, event.target.value)}
        >
          <option value="" disabled>
            Vælg …
          </option>
          {p.candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {show(c)}
            </option>
          ))}
          <option value="new">Nyt show</option>
        </Field>
      ))}
    </div>
  );
}

export default function ShowImportPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function upload(event) {
    event.preventDefault();
    const chosen = new FormData(event.currentTarget).get('file');
    setError('');
    setPreview(null);
    setChoices({});
    setResult(null);
    try {
      setPreview(await uploadFile('/api/show-imports/preview', chosen));
      setFile(chosen);
    } catch (err) {
      setError(err.message);
    }
  }

  async function approve() {
    setError('');
    const matches = preview.possible.map((p) => `${p.row}:${choices[p.row]}`).join(',');
    const query = `token=${encodeURIComponent(preview.token)}${matches ? `&matches=${encodeURIComponent(matches)}` : ''}`;
    try {
      setResult(await uploadFile(`/api/show-imports/apply?${query}`, file));
    } catch (err) {
      setError(err.status === 409 ? 'Data er ændret – upload igen' : err.message);
    }
    setPreview(null);
  }

  const undecided = preview?.possible.some((p) => !choices[p.row]);

  return (
    <>
      <PageHead title="Importér shows" num="/04" />
      <ErrorText>{error}</ErrorText>

      <Section title="Upload fil">
        <form onSubmit={upload} className="grid items-end gap-5 md:grid-cols-[1fr_auto]">
          <Field label="Udtræk fra SystemOne (.xlsx eller .csv, maks 2 MB)" name="file" type="file" accept=".xlsx,.csv" required />
          <Button type="submit">
            Forhåndsvis <span aria-hidden="true">→</span>
          </Button>
        </form>
      </Section>

      {preview && (
        <Section title="Forhåndsvisning">
          <Summary summary={preview.summary} />
          {preview.warnings.map((w, i) => (
            <p key={i} className="normal-case">
              {w}
            </p>
          ))}
          {preview.errors.map((e, i) => (
            <ErrorText key={i}>
              Række {e.row}: {e.message}
            </ErrorText>
          ))}
          {kinds
            .filter(({ key, line }) => line && preview.changes[key].length > 0)
            .map(({ key, label, line }) => (
              <div key={key} className="flex flex-col gap-2">
                <h3 className="text-[11px] text-muted">{label}</h3>
                <ul className="flex flex-col gap-1 normal-case">
                  {preview.changes[key].map((item, i) => (
                    <li key={i}>{line(item)}</li>
                  ))}
                </ul>
              </div>
            ))}
          {preview.possible.length > 0 && (
            <PossibleMatches
              possible={preview.possible}
              choices={choices}
              onChoose={(row, value) => setChoices((current) => ({ ...current, [row]: value }))}
            />
          )}
          <Button className="self-start" disabled={preview.errors.length > 0 || undecided} onClick={approve}>
            OK <span aria-hidden="true">→</span>
          </Button>
        </Section>
      )}

      {result && (
        <Section title={result.upToDate ? 'Ajourført' : 'Importen er gennemført'}>
          {result.upToDate ? (
            <p className="text-muted">Udtrækket giver ingen ændringer.</p>
          ) : (
            <Summary summary={result.summary} />
          )}
        </Section>
      )}
    </>
  );
}
