import { dateText } from '../format.js';
import { Badges } from './ShowTable.jsx';
import Table from './Table.jsx';

// Samme regel som backend (parseSystemoneName): artistnavnet kan selv indeholde " - ", så der deles ved det sidste.
const artistOf = (name) => name.slice(0, name.lastIndexOf(' - ')) || name;

// Samme nøgler som summary og changes i API'et; key er også mærket i Badges.
export const kinds = [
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

// Nye rækker har endnu intet id, så de tages ud af runden med rækkenummeret (excludeRows/excludeShows i API'et).
export const exclusionKey = (i) => (i.key === 'new' ? `r${i.row}` : `s${i.show.id}`);

// Et show, der allerede er taget ud, tages med igen på showsiden, ikke her.
function InRound({ item, excluded, onToggle }) {
  if (item.show.sendExcluded) return <span className="text-label text-muted">Sendes ikke ud</span>;
  const key = exclusionKey(item);
  return (
    <input
      type="checkbox"
      aria-label={`Med i ugens runde: ${item.show.venue ?? 'show'} ${dateText(item.show.startDate, item.show.endDate)}`}
      checked={!excluded.has(key)}
      onChange={() => onToggle(key)}
    />
  );
}

export function Counters({ summary }) {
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

function ArtistChanges({ name, items, excluded, onToggle }) {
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
      <Table label={`Ændringer for ${name}`} headers={['Med i runden', 'Status', 'Række', 'Dato', 'Tid', 'Venue', 'By', 'Setup', 'Ændring']}>
        {items.map((i) => (
          <tr key={`${i.key}-${i.row ?? i.show.id}`} className={`normal-case ${excluded.has(exclusionKey(i)) ? 'text-muted' : ''}`}>
            <td>
              <InRound item={i} excluded={excluded} onToggle={onToggle} />
            </td>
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

// Sammenfoldet per artist, så en stor import kan læses artist for artist. Et show taget ud af runden importeres
// stadig, men dets ændringer gennemgås og sendes ikke.
export function ChangesPerArtist({ changes, excluded, onToggle }) {
  const byArtist = Map.groupBy(flatten(changes), (i) => artistOf(i.show.systemoneName));
  if (byArtist.size === 0) return null;
  return (
    <div className="flex flex-col">
      <h3 className="border-b border-ink pb-2 text-label text-muted">Ændringer per artist</h3>
      {[...byArtist].map(([name, items]) => (
        <ArtistChanges key={name} name={name} items={items} excluded={excluded} onToggle={onToggle} />
      ))}
    </div>
  );
}
