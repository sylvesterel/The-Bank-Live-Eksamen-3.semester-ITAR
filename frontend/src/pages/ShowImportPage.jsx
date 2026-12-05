import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import { Badges } from '../components/ShowTable.jsx';
import Table from '../components/Table.jsx';
import { dateText, weekday } from '../format.js';

// Row og ShowRef har samme felter, så én tekst beskriver både en række i filen og et eksisterende show.
const showText = (s) =>
  [`${weekday(s.startDate, s.endDate)} ${dateText(s.startDate, s.endDate)}`, s.timeText, `${s.venue}, ${s.city}`, s.systemoneName]
    .filter(Boolean)
    .join(' · ');

// Samme regel som backend (parseSystemoneName): artistnavnet kan selv indeholde " - ", så der deles ved det sidste.
const artistOf = (name) => name.slice(0, name.lastIndexOf(' - ')) || name;

// Samme nøgler som summary og changes i API'et; key er også mærket i Badges.
const kinds = [
  { key: 'new', label: 'Nye shows', count: 'nye' },
  { key: 'changed', label: 'Ændrede shows', count: 'ændrede' },
  { key: 'missing', label: 'Mangler i SystemOne', count: 'mangler' },
  { key: 'returned', label: 'Tilbage i SystemOne', count: 'tilbage' },
  { key: 'possible', label: 'Mulige match' },
  { key: 'newSetups', label: 'Nye setups' },
];

// Én form for alle fire slags, så de kan stå i samme tabel per artist.
const flatten = (changes) => [
  ...changes.new.map((r) => ({ key: 'new', row: r.row, show: r })),
  ...changes.changed.map((c) => ({ key: 'changed', row: c.row, show: c.show, fields: c.fields })),
  ...changes.missing.map((s) => ({ key: 'missing', show: s })),
  ...changes.returned.map((r) => ({ key: 'returned', row: r.row, show: r.show })),
];

function Counters({ summary }) {
  const shown = kinds.filter(({ key }) => summary[key] > 0);
  if (shown.length === 0) return <p className="normal-case">Udtrækket giver ingen ændringer.</p>;
  return (
    <dl className="flex flex-wrap gap-y-5">
      {shown.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1 border-l border-ink px-5 first:border-l-0 first:pl-0">
          <dt className="text-label text-muted">{label}</dt>
          <dd className="font-display text-5xl font-semibold tracking-[-.03em]">{summary[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

function FieldChanges({ fields }) {
  return fields.map((f) => (
    <div key={f.field}>
      {f.label} <span className="text-muted line-through">{f.from ?? '–'}</span> → <span className="font-medium">{f.to ?? '–'}</span>
    </div>
  ));
}

function ArtistChanges({ name, items }) {
  const counts = kinds
    .filter(({ count }) => count)
    .map(({ key, count }) => [items.filter((i) => i.key === key).length, count])
    .filter(([n]) => n > 0)
    .map(([n, count]) => `${n} ${count}`)
    .join(' · ');
  return (
    <details className="border-b border-soft py-2">
      <summary className="cursor-pointer normal-case">
        <span className="font-medium">{name}</span> <span className="text-muted">{counts}</span>
      </summary>
      <Table label={`Ændringer for ${name}`} headers={['Status', 'Række', 'Dato', 'Tid', 'Venue', 'By', 'Setup', 'Ændring']}>
        {items.map((i) => (
          <tr key={`${i.key}-${i.row ?? i.show.id}`} className="normal-case">
            <td>
              <Badges show={{ badges: [i.key] }} />
            </td>
            <td>{i.row ?? '–'}</td>
            <td className="whitespace-nowrap">{dateText(i.show.startDate, i.show.endDate)}</td>
            <td className="whitespace-nowrap">{i.show.timeText || '–'}</td>
            <td className="font-medium">{i.show.venue}</td>
            <td>{i.show.city}</td>
            <td>{i.show.systemoneName.slice(artistOf(i.show.systemoneName).length + 3)}</td>
            <td>{i.fields && <FieldChanges fields={i.fields} />}</td>
          </tr>
        ))}
      </Table>
    </details>
  );
}

function PossibleMatches({ possible, choices, onChoose }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="border-b border-ink pb-2 text-label text-muted">Mulige match – vælg det eksisterende show eller nyt show</h3>
      {possible.map((p) => (
        <Field
          key={p.row}
          as="select"
          label={`Række ${p.row}: ${showText(p)}`}
          className="[&_label]:normal-case"
          value={choices[p.row] ?? ''}
          onChange={(event) => onChoose(p.row, event.target.value)}
        >
          <option value="" disabled>
            Vælg …
          </option>
          {p.candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {showText(c)}
            </option>
          ))}
          <option value="new">Nyt show</option>
        </Field>
      ))}
    </div>
  );
}

export default function ShowImportPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({});
  const [error, setError] = useState('');

  async function upload(event) {
    event.preventDefault();
    const chosen = new FormData(event.currentTarget).get('file');
    setError('');
    setPreview(null);
    setChoices({});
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
      const result = await uploadFile(`/api/show-imports/apply?${query}`, file);
      const notice = result.upToDate ? 'Ajourført: udtrækket giver ingen ændringer.' : 'Importen er gennemført.';
      navigate('/runde', { state: { notice } });
    } catch (err) {
      setError(err.status === 409 ? 'Data er ændret – upload igen' : err.message);
      setPreview(null);
    }
  }

  const undecided = preview?.possible.filter((p) => !choices[p.row]).length ?? 0;
  const blocked = preview?.errors.length > 0 ? 'Ret fejlene i filen, og upload igen.' : undecided > 0 && `Vælg match for ${undecided} ${undecided === 1 ? 'række' : 'rækker'}.`;
  const byArtist = preview && Map.groupBy(flatten(preview.changes), (i) => artistOf(i.show.systemoneName));

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link to="/shows" className="self-start text-label text-muted hover:text-ink">
          <span aria-hidden="true">← </span>Shows
        </Link>
        <PageHead
          title="Importér shows"
          compact
          action={
            preview && (
              <>
                {blocked && <span className="text-muted normal-case">{blocked}</span>}
                <Button disabled={Boolean(blocked)} onClick={approve}>
                  Godkend import <span aria-hidden="true">→</span>
                </Button>
              </>
            )
          }
        />
      </div>
      <ErrorText>{error}</ErrorText>

      <form onSubmit={upload} className="flex flex-wrap items-end gap-5">
        <Field label="Udtræk fra SystemOne (.xlsx eller .csv, maks 2 MB)" name="file" type="file" accept=".xlsx,.csv" required className="min-w-72 flex-1" />
        <Button type="submit" variant={preview ? 'ghost' : 'primary'}>
          Forhåndsvis <span aria-hidden="true">→</span>
        </Button>
      </form>

      {preview && (
        <Section title="Forhåndsvisning">
          <Counters summary={preview.summary} />
          {preview.warnings.map((w, i) => (
            <p key={i} className="max-w-prose leading-relaxed normal-case">
              {w}
            </p>
          ))}
          {preview.errors.map((e, i) => (
            <ErrorText key={i}>
              Række {e.row}: {e.message}
            </ErrorText>
          ))}
          {preview.possible.length > 0 && (
            <PossibleMatches
              possible={preview.possible}
              choices={choices}
              onChoose={(row, value) => setChoices((current) => ({ ...current, [row]: value }))}
            />
          )}
          {preview.changes.newSetups.length > 0 && (
            <p className="normal-case">
              <span className="text-label text-muted uppercase">Nye setups </span>
              {preview.changes.newSetups.join(', ')}
            </p>
          )}
          {byArtist.size > 0 && (
            <div className="flex flex-col">
              <h3 className="border-b border-ink pb-2 text-label text-muted">Ændringer per artist</h3>
              {[...byArtist].map(([name, items]) => (
                <ArtistChanges key={name} name={name} items={items} />
              ))}
            </div>
          )}
        </Section>
      )}
    </>
  );
}
