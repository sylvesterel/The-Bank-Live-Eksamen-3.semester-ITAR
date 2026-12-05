import { Link, useSearchParams } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import ShowTable from '../components/ShowTable.jsx';
import useList from '../useList.js';

export default function ShowsPage() {
  // Filteret ligger i adressen, så det overlever et klik ind på et show og tilbage.
  const [params, setParams] = useSearchParams();
  const artistId = params.get('artistId') ?? '';
  const { list: artists, error: artistsError } = useList('/api/artists');
  const { list: shows, error } = useList(`/api/shows${artistId ? `?artistId=${encodeURIComponent(artistId)}` : ''}`);

  return (
    <>
      <PageHead title="Shows" num="/04" />
      <ErrorText>{error || artistsError}</ErrorText>

      <Section title="Alle shows">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <Field
            as="select"
            label="Artist"
            className="w-full max-w-sm"
            value={artistId}
            onChange={(event) => setParams(event.target.value ? { artistId: event.target.value } : {})}
          >
            <option value="">Alle artister</option>
            {artists?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Field>
          <Button as={Link} to="/shows/import" variant="ghost">
            Importér udtræk <span aria-hidden="true">→</span>
          </Button>
        </div>
        {shows === null && !error && <p className="text-muted">Henter shows …</p>}
        {shows?.length === 0 && (
          <EmptyState>{artistId ? 'Artisten har ingen shows.' : 'Der er ingen shows endnu. Importér et udtræk fra SystemOne.'}</EmptyState>
        )}
        {shows?.length > 0 && <ShowTable label="Shows" shows={shows} />}
      </Section>
    </>
  );
}
