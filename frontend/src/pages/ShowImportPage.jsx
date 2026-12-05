import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import { ChangesPerArtist, Counters } from '../components/ImportChanges.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import { dateText, weekday } from '../format.js';

// Row og ShowRef har samme felter, så én tekst beskriver både en række i filen og et eksisterende show.
const showText = (s) =>
  [`${weekday(s.startDate, s.endDate)} ${dateText(s.startDate, s.endDate)}`, s.timeText, `${s.venue}, ${s.city}`, s.systemoneName]
    .filter(Boolean)
    .join(' · ');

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
          <ChangesPerArtist changes={preview.changes} />
        </Section>
      )}
    </>
  );
}
