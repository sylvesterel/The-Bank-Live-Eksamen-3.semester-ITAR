import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import FileField from '../components/FileField.jsx';
import { ChangesPerArtist, changeItems, Counters, exclusionKey } from '../components/ImportChanges.jsx';
import ImportFilter from '../components/ImportFilter.jsx';
import PossibleMatches, { matchItem } from '../components/ImportMatches.jsx';
import ImportRoundChoice from '../components/ImportRoundChoice.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { inRange } from '../periods.js';
import { useAutomatic } from '../useMode.js';

// I automatisk drift er der intet at uploade; et gammelt link hertil siger det i stedet for at vise en formular, der
// ville konkurrere med hentningen.
export default function ShowImportPage() {
  const automatic = useAutomatic();
  if (automatic === false) return <ShowImport />;
  return (
    <>
      <PageHead crumbs={[['/shows', 'Shows']]} title="Importér shows" />
      {automatic && <EmptyState>Shows hentes automatisk fra SystemOne, så der er ikke noget at importere.</EmptyState>}
    </>
  );
}

function ShowImport() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({});
  const [mode, setMode] = useState('');
  const [excluded, setExcluded] = useState(new Set());
  const [error, setError] = useState('');
  // Perioden står i URL'en som i de andre lister; forhåndsvisningen er hentet, så rækkerne filtreres her
  const [params, setParams] = useSearchParams();
  const period = { from: params.get('fra') ?? '', to: params.get('til') ?? '' };
  const inPeriod = (s) => inRange(s.startDate, period.from, period.to);
  // Et uafgjort match blokerer importen, så det står altid, også uden for perioden
  const possible = preview?.possible.filter((p) => inPeriod(p) || !choices[p.row]) ?? [];
  const items = preview ? changeItems(preview.changes).filter(inPeriod) : [];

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
          <ImportFilter
            period={period}
            onPeriod={({ from, to }) => setParams(Object.fromEntries(Object.entries({ fra: from, til: to }).filter(([, v]) => v)), { replace: true })}
            items={[...possible.map((p) => matchItem(p, choices[p.row])).filter(Boolean), ...items]}
            excluded={excluded}
            onExcluded={setExcluded}
          />
          {possible.length > 0 && (
            <PossibleMatches
              possible={possible}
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
          <ChangesPerArtist items={items} excluded={excluded} onToggle={toggleExcluded} />
        </Section>
      )}
    </>
  );
}
