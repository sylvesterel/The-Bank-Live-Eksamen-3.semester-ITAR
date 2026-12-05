import { Link, useSearchParams } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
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

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <label className="flex items-center gap-3">
            <span className="text-[11px] text-muted">Artist</span>
            <select
              value={artistId}
              onChange={(event) => setParams(event.target.value ? { artistId: event.target.value } : {})}
              className="border-0 border-b border-ink bg-transparent py-1"
            >
              <option value="">Alle artister</option>
              {artists?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <Button as={Link} to="/shows/import" size="sm">
            Importér udtræk <span aria-hidden="true">→</span>
          </Button>
        </div>

        {shows === null && !error && <p className="text-muted normal-case">Henter shows …</p>}
        {shows?.length === 0 && (
          <EmptyState>{artistId ? 'Artisten har ingen shows.' : 'Der er ingen shows endnu. Importér et udtræk fra SystemOne.'}</EmptyState>
        )}
        {shows?.length > 0 && <ShowTable label="Shows" shows={shows} />}
      </div>
    </>
  );
}
