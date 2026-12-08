import { useState } from 'react';
import { Link } from 'react-router';
import { uploadFile } from '../api.js';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import FileField from '../components/FileField.jsx';
import { Counters } from '../components/ImportChanges.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';

const member = (m) => `${m.systemoneName}: ${m.name} (${m.email}) – ${m.relation}`;
const change = (label, diff) => diff && `${label} ${diff.from} → ${diff.to}`;

// Samme nøgler som ImportSummary og changes i API'et, så tal og lister deler overskrifter.
const kinds = [
  { key: 'newArtists', label: 'Nye artister', line: (name) => name },
  { key: 'newSetups', label: 'Nye setups', line: (name) => name },
  { key: 'newFreelancers', label: 'Nye freelancere', line: (f) => `${f.name} (${f.email}) · ${f.phone}` },
  {
    key: 'updatedFreelancers',
    label: 'Ændrede freelancere',
    line: (f) => [f.email, change('navn', f.name), change('telefon', f.phone)].filter(Boolean).join(' · '),
  },
  { key: 'addedMembers', label: 'Tilføjede tilknytninger', line: member },
  { key: 'changedRelations', label: 'Ændrede relationer', line: (m) => `${member(m)} (før: ${m.fromRelation})` },
  { key: 'removedMembers', label: 'Fjernede tilknytninger', line: member, removed: true },
];

export default function ArtistImportPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function upload(event) {
    event.preventDefault();
    const chosen = new FormData(event.currentTarget).get('file');
    setError('');
    setPreview(null);
    setResult(null);
    try {
      setPreview(await uploadFile('/api/artist-imports/preview', chosen));
      setFile(chosen);
    } catch (err) {
      setError(err.message);
    }
  }

  async function approve() {
    setError('');
    try {
      setResult(await uploadFile(`/api/artist-imports/apply?token=${encodeURIComponent(preview.token)}`, file));
    } catch (err) {
      setError(err.status === 409 ? 'Data er ændret – upload igen' : err.message);
    }
    setPreview(null);
  }

  const total = preview ? kinds.reduce((sum, { key }) => sum + preview.summary[key], 0) : 0;
  const blocked = preview?.errors.length > 0 ? 'Ret fejlene i filen, og upload igen.' : total === 0 && 'Filen giver ingen ændringer.';

  return (
    <>
      <PageHead
        title="Importér artister"
        crumbs={[['/artister', 'Artister']]}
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
        <FileField label="Artistudtræk (.xlsx eller .csv, maks 2 MB)" name="file" accept=".xlsx,.csv" required className="min-w-72 flex-1" />
        <Button type="submit" variant={preview ? 'ghost' : 'primary'}>
          Forhåndsvis <span aria-hidden="true">→</span>
        </Button>
      </form>

      {preview && (
        <Section title="Forhåndsvisning">
          <Counters summary={preview.summary} kinds={kinds} />
          {preview.errors.map((e, i) => (
            <ErrorText key={i}>
              Række {e.row}: {e.message}
            </ErrorText>
          ))}
          {/* En første import giver hundredvis af linjer; lange lister er foldet sammen bag deres antal, så siden kan
              overskues. Fjernede tilknytninger står altid åbne, fordi de sletter noget. */}
          {kinds
            .filter(({ key }) => preview.changes[key].length > 0)
            .map(({ key, label, line, removed }) => (
              <details key={key} open={removed || preview.changes[key].length <= 10} className="flex flex-col gap-2">
                <summary className="cursor-pointer text-label text-muted">
                  {label} · {preview.changes[key].length}
                </summary>
                <ul className="flex flex-col gap-1 pt-2 normal-case">
                  {preview.changes[key].map((item, i) => (
                    <li key={i} className={removed ? 'self-start border border-dashed border-ink px-2 py-0.5' : undefined}>
                      {removed && <span aria-hidden="true">− </span>}
                      {line(item)}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
        </Section>
      )}

      {result && (
        <Section title="Importen er gennemført">
          <Counters summary={result} kinds={kinds} />
          <Button as={Link} to="/artister" variant="ghost" className="self-start">
            Gå til Artister <span aria-hidden="true">→</span>
          </Button>
        </Section>
      )}
    </>
  );
}
