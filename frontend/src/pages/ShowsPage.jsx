import { Link } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import SearchField from '../components/SearchField.jsx';
import ShowTable from '../components/ShowTable.jsx';
import Tabs from '../components/Tabs.jsx';
import useList from '../useList.js';
import usePaged from '../usePaged.js';

// Kommende er standard, fordi det er dem, der arbejdes med; tidligere kommer nyeste først fra serveren (FR-009).
export const periods = [
  { id: 'coming', label: 'Kommende', word: 'kommende ' },
  { id: 'past', label: 'Tidligere', word: 'tidligere ' },
  { id: 'all', label: 'Alle', word: '' },
];

// Den tomme liste siger, hvilket filter der tømte den, så man ved, hvad der skal slås fra.
function emptyText({ period, artist, edited, q }) {
  if (period.id === 'all' && !artist && !edited && !q) return 'Der er ingen shows endnu. Importér et udtræk fra SystemOne.';
  const parts = [
    `Ingen ${period.word}shows`,
    artist && ` for ${artist}`,
    edited && ' med freelancere ændret manuelt',
    q && ` matcher "${q}"`,
  ];
  return `${parts.filter(Boolean).join('')}.`;
}

export default function ShowsPage() {
  const shows = usePaged('/api/shows', [
    ['periode', 'period'],
    ['artist', 'artistId'],
    ['manuelt', 'freelancersEdited'],
    ['soeg', 'q'],
  ]);
  const { list: artists, error: artistsError } = useList('/api/artists');
  const period = periods.find((p) => p.id === shows.filter('periode')) ?? periods[0];
  const artistId = shows.filter('artist');
  const edited = shows.filter('manuelt') === 'true';
  const q = shows.filter('soeg');
  const artist = artists?.find((a) => String(a.id) === artistId)?.name ?? (artistId && 'artisten');
  const pager = <Pager label="Shows" page={shows.page} size={shows.size} total={shows.total} onPage={shows.setPage} />;

  return (
    <>
      <PageHead
        title="Shows"
        action={
          <Button as={Link} to="/shows/import">
            Importér shows <span aria-hidden="true">→</span>
          </Button>
        }
      />
      <ErrorText>{shows.error || artistsError}</ErrorText>

      <div className="flex flex-col gap-5">
        <Tabs label="Periode" value={period.id} onChange={(id) => shows.setFilter('periode', id === 'coming' ? '' : id)} tabs={periods} />
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <SearchField
            label="Søg"
            placeholder="Artist, setup, venue eller by"
            value={q}
            onChange={(value) => shows.setFilter('soeg', value)}
            className="min-w-72"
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
        {shows.items?.length === 0 && <EmptyState>{emptyText({ period, artist, edited, q })}</EmptyState>}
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
