import { useState } from 'react';
import { useNavigate } from 'react-router';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import FileField from '../components/FileField.jsx';
import { ChangesPerArtist, Counters, exclusionKey } from '../components/ImportChanges.jsx';
import ImportRoundChoice from '../components/ImportRoundChoice.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import { dateText, place, weekday } from '../format.js';

// Row og ShowRef har samme felter, så én tekst beskriver både en række i filen og et eksisterende show.
const showText = (s) =>
  [`${weekday(s.startDate, s.endDate)} ${dateText(s.startDate, s.endDate)}`, s.timeText, place(s), s.systemoneName]
    .filter(Boolean)
    .join(' · ');

// Et afgjort match kan tages ud af runden som enhver anden række: som nyt show med rækkenummeret, som eksisterende
// show med dets id. Før valget findes der intet at tage ud.
function matchItem(p, choice) {
  if (choice === 'new') return { key: 'new', row: p.row };
  const show = p.candidates.find((c) => String(c.id) === choice);
  return show && { key: 'match', show };
}

function MatchInRound({ item, excluded, onToggle }) {
  if (!item) return null;
  if (item.show?.sendExcluded) return <span className="py-2.5 text-label text-muted">Sendes ikke ud</span>;
  const key = exclusionKey(item);
  return (
    <label className="flex items-center gap-2 py-2.5 text-label">
      <input type="checkbox" checked={!excluded.has(key)} onChange={() => onToggle(key)} />
      Med i runden
    </label>
  );
}

function PossibleMatches({ possible, choices, onChoose, excluded, onToggle }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="border-b border-ink pb-2 text-label text-muted">Mulige match – vælg det eksisterende show eller nyt show</h3>
      {possible.map((p) => (
        <div key={p.row} className="flex flex-wrap items-end gap-5">
          <Field
            as="select"
            label={`Række ${p.row}: ${showText(p)}`}
            className="min-w-72 flex-1 [&_label]:normal-case"
            value={choices[p.row] ?? ''}
            onChange={(event) => onChoose(p, event.target.value)}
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
          <MatchInRound item={matchItem(p, choices[p.row])} excluded={excluded} onToggle={onToggle} />
        </div>
      ))}
    </div>
  );
}

export default function ShowImportPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({});
  const [mode, setMode] = useState('');
  const [excluded, setExcluded] = useState(new Set());
  const [error, setError] = useState('');

  async function upload(event) {
    event.preventDefault();
    const chosen = new FormData(event.currentTarget).get('file');
    setError('');
    setPreview(null);
    setChoices({});
    setMode('');
    setExcluded(new Set());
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
    const params = new URLSearchParams({ token: preview.token });
    if (matches) params.set('matches', matches);
    if (mode) params.set('mode', mode);
    for (const [prefix, name] of [['r', 'excludeRows'], ['s', 'excludeShows']]) {
      const ids = [...excluded].filter((key) => key[0] === prefix).map((key) => key.slice(1));
      if (ids.length) params.set(name, ids.join(','));
    }
    try {
      const result = await uploadFile(`/api/show-imports/apply?${params}`, file);
      const notice = result.upToDate ? 'Ajourført: udtrækket giver ingen ændringer.' : 'Importen er gennemført.';
      const roundNotice = { restart: 'Ugens runde er startet forfra. ', update: 'Ugens runde er opdateret. ' }[mode] ?? '';
      navigate('/runde', { state: { notice: roundNotice + notice } });
    } catch (err) {
      // Serverens besked siger, om data er ændret, eller om runden er blevet låst i mellemtiden
      setError(err.message);
      setPreview(null);
    }
  }

  function toggleExcluded(key) {
    const next = new Set(excluded);
    if (!next.delete(key)) next.add(key);
    setExcluded(next);
  }

  // Et nyt valg kommer med i runden; et fravalg hørte til det gamle valg.
  function choose(p, value) {
    const old = matchItem(p, choices[p.row]);
    if (old && excluded.has(exclusionKey(old))) toggleExcluded(exclusionKey(old));
    setChoices((current) => ({ ...current, [p.row]: value }));
  }

  const undecided = preview?.possible.filter((p) => !choices[p.row]).length ?? 0;
  const locked = preview?.round.locked && !mode;
  const blocked =
    (preview?.errors.length > 0 && 'Ret fejlene i filen, og upload igen.') ||
    (undecided > 0 && `Vælg match for ${undecided} ${undecided === 1 ? 'række' : 'rækker'}.`) ||
    (locked && 'Ugens runde er i gang. Vælg nedenfor.');

  return (
    <>
      <PageHead
        crumbs={[['/shows', 'Shows']]}
        title="Importér shows"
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
      <ErrorText>{error}</ErrorText>

      <form onSubmit={upload} className="flex flex-wrap items-end gap-5">
        <FileField label="Udtræk fra SystemOne (.xlsx eller .csv, maks 2 MB)" name="file" accept=".xlsx,.csv" required className="min-w-72 flex-1" />
        <Button type="submit" variant={preview ? 'ghost' : 'primary'}>
          Forhåndsvis <span aria-hidden="true">→</span>
        </Button>
      </form>

      {preview?.round.locked && <ImportRoundChoice round={preview.round} mode={mode} onMode={setMode} />}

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
              onChoose={choose}
              excluded={excluded}
              onToggle={toggleExcluded}
            />
          )}
          {preview.changes.newSetups.length > 0 && (
            <p className="normal-case">
              <span className="text-label text-muted uppercase">Nye setups </span>
              {preview.changes.newSetups.join(', ')}
            </p>
          )}
          <ChangesPerArtist changes={preview.changes} excluded={excluded} onToggle={toggleExcluded} />
        </Section>
      )}
    </>
  );
}
