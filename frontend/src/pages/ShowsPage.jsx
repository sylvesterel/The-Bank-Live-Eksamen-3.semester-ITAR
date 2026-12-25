import { Link } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import PeriodSelect from '../components/PeriodSelect.jsx';
import SearchField from '../components/SearchField.jsx';
import ShowTable from '../components/ShowTable.jsx';
import Tabs from '../components/Tabs.jsx';
import { periods } from '../showFields.js';
import useList from '../useList.js';
import { useAutomatic } from '../useMode.js';
import usePaged from '../usePaged.js';

// Den tomme liste siger, hvilket filter der tømte den, så man ved, hvad der skal slås fra.
function emptyText({ automatic, period, range, artist, edited, q }) {
  if (period.id === 'all' && !range && !artist && !edited && !q) {
    return `Der er ingen shows endnu. ${automatic ? 'De hentes automatisk fra SystemOne.' : 'Importér et udtræk fra SystemOne.'}`;
  }
  const parts = [
    `Ingen ${period.word}shows`,
    range && ' i den valgte periode',
    artist && ` for ${artist}`,
    edited && ' med freelancere ændret manuelt',
    q && ` matcher "${q}"`,
  ];
  return `${parts.filter(Boolean).join('')}.`;
}

export default function ShowsPage() {
  const shows = usePaged('/api/shows', [
    ['periode', 'period'],
    ['fra', 'from'],
    ['til', 'to'],
    ['artist', 'artistId'],
    ['manuelt', 'freelancersEdited'],
    ['soeg', 'q'],
  ]);
  const { list: artists, error: artistsError } = useList('/api/artists');
  const automatic = useAutomatic();
  const period = periods.find((p) => p.id === shows.filter('periode')) ?? periods[0];
  const artistId = shows.filter('artist');
  const edited = shows.filter('manuelt') === 'true';
  const q = shows.filter('soeg');
  const range = shows.filter('fra') || shows.filter('til');
  const artist = artists?.find((a) => String(a.id) === artistId)?.name ?? (artistId && 'artisten');
  const pager = <Pager label="Shows" page={shows.page} size={shows.size} total={shows.total} onPage={shows.setPage} />;

  return (
    <>
      <PageHead
        title="Shows"
        action={
          automatic === false && (
            <Button as={Link} to="/shows/import">
              Importér shows <span aria-hidden="true">→</span>
            </Button>
          )
        }
      />
      <ErrorText>{shows.error || artistsError}</ErrorText>

      <div className="flex flex-col gap-5">
        <Tabs label="Kommende eller tidligere" value={period.id} onChange={(id) => shows.setFilter('periode', id === 'coming' ? '' : id)} tabs={periods} />
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <SearchField
            label="Søg"
            placeholder="Artist, setup, venue eller by"
            value={q}
            onChange={(value) => shows.setFilter('soeg', value)}
            className="min-w-72"
          />
          <PeriodSelect
            from={shows.filter('fra')}
            to={shows.filter('til')}
            onChange={({ from, to }) => shows.setFilters({ fra: from, til: to })}
            className="min-w-48"
          />
          <label className="flex items-center gap-3 py-2.5">
            <span className="text-label text-muted">Artist</span>
            <select
              value={artistId}
              onChange={(event) => shows.setFilter('artist', event.target.value)}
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
          <label className="flex cursor-pointer items-center gap-2 py-2.5">
            <input type="checkbox" checked={edited} onChange={(event) => shows.setFilter('manuelt', event.target.checked ? 'true' : '')} />
            <span className="text-label text-muted">Kun shows ændret manuelt</span>
          </label>
        </div>

        {shows.items === null && !shows.error && <p className="text-muted normal-case">Henter shows …</p>}
        {shows.items?.length === 0 && <EmptyState>{emptyText({ automatic, period, range, artist, edited, q })}</EmptyState>}
        {shows.items?.length > 0 && (
          <div className="flex flex-col gap-2">
            {pager}
            <ShowTable label="Shows" shows={shows.items} />
            {shows.total > shows.size && pager}
          </div>
        )}
      </div>
    </>
  );
}
