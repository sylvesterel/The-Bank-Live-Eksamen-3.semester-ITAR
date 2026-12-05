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
  const edited = params.get('freelancere') === 'manuelt';
  const query = new URLSearchParams({ ...(artistId && { artistId }), ...(edited && { freelancersEdited: 'true' }) }).toString();
  const { list: artists, error: artistsError } = useList('/api/artists');
  const { list: shows, error } = useList(`/api/shows${query ? `?${query}` : ''}`);

  // Ét filter ændres ad gangen; de andre bliver stående i adressen.
  const setFilter = (key, value) =>
    setParams((p) => {
      if (value) p.set(key, value);
      else p.delete(key);
      return p;
    });

  return (
    <>
      <PageHead
        title="Shows"
        action={
          <Button as={Link} to="/shows/import">
            Importér udtræk <span aria-hidden="true">→</span>
          </Button>
        }
      />
      <ErrorText>{error || artistsError}</ErrorText>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <label className="flex items-center gap-3">
            <span className="text-label text-muted">Artist</span>
            <select
              value={artistId}
              onChange={(event) => setFilter('artistId', event.target.value)}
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
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={edited} onChange={(event) => setFilter('freelancere', event.target.checked ? 'manuelt' : '')} />
            <span className="text-label text-muted">Kun manuelt ændrede freelancere</span>
          </label>
        </div>

        {shows === null && !error && <p className="text-muted normal-case">Henter shows …</p>}
        {shows?.length === 0 && (
          <EmptyState>
            {edited
              ? 'Ingen shows har manuelt ændrede freelancere.'
              : artistId
                ? 'Artisten har ingen shows.'
                : 'Der er ingen shows endnu. Importér et udtræk fra SystemOne.'}
          </EmptyState>
        )}
        {shows?.length > 0 && <ShowTable label="Shows" shows={shows} />}
      </div>
    </>
  );
}
