import { Fragment, useEffect, useRef } from 'react';
import { place, plural, shortDate } from '../format.js';
import { showChangeText } from '../showFields.js';
import { kinds } from './ImportChanges.jsx';
import { Badges } from './ShowTable.jsx';
import Table from './Table.jsx';

// Det, der kræver mest omtanke, står først: ændrede felter, så shows der er forsvundet eller kommet tilbage.
const order = ['changed', 'missing', 'returned', 'new'];
const groupTitle = Object.fromEntries(kinds.map((k) => [k.key, k.label]));
const kindsOf = (show) => order.filter((kind) => show.changes.some((c) => c.kind === kind));

// Showets vigtigste ændring afgør gruppen, så hvert show står én gang. Kalderen bruger samme rækkefølge til ↑/↓.
export function sortForReview(shows) {
  const rank = (show) => order.indexOf(kindsOf(show)[0] ?? 'new');
  return shows.toSorted((a, b) => rank(a) - rank(b));
}

const fullDate = (show) => `${shortDate(show.startDate, show.endDate)} ${show.startDate.slice(0, 4)}`;

// Kun det, der er ændret, så øjet ikke skal lede; uændrede felter står i panelet.
function WhatChanged({ show, corrections }) {
  const fields = show.changes.filter((c) => c.kind === 'changed');
  const text = fields.map((c) => `${c.label}: ${c.oldValue || '–'} → ${c.newValue || '–'}`).join(' · ');
  // Gruppelinjen er showets slags; et mærke står kun ved det, gruppen ikke siger (fx "Ændret dag" i "Ændrede shows").
  const group = kindsOf(show)[0] ?? 'new';
  const extra = { ...show, tags: show.tags.filter((t) => t.key !== group) };
  return (
    <div className="flex min-w-0 items-baseline gap-3">
      {(extra.tags.length > 0 || show.state === 'cancelled') && (
        <span className="flex shrink-0 gap-1.5">
          <Badges show={extra} />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate" title={text || undefined}>
        {fields.length === 0 && <span className="text-muted">{showChangeText[kindsOf(show)[0]]}</span>}
        {fields.map((c, i) => (
          <Fragment key={c.id}>
            {i > 0 && <span className="text-muted"> · </span>}
            {c.label}: <del className="text-muted">{c.oldValue || '–'}</del> → <span className="font-medium">{c.newValue || '–'}</span>
          </Fragment>
        ))}
      </span>
      {corrections.length > 0 && <span className="shrink-0 text-muted">{plural(corrections.length, 'rettelse', 'rettelser')}</span>}
    </div>
  );
}

// ↑/↓ flytter fokus mellem rækkernes knapper, også hen over gruppelinjerne. Er panelet åbent, flytter det selv
// valget med samme taster, så de følges ad.
function moveFocus(event) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  const buttons = [...event.currentTarget.closest('tbody').querySelectorAll('button')];
  buttons[buttons.indexOf(event.currentTarget) + (event.key === 'ArrowUp' ? -1 : 1)]?.focus();
}

const headers = ['Dato', 'Venue · by', 'Hvad er ændret'];

// Ændringerne til gennemgang, grupperet efter slags med antal (gruppelinjen er typemærket). Ingen knapper i rækkerne: et klik på rækken
// (eller Enter på datoen) åbner showet i panelet. Ingen vandret rul: lange celler afkortes og står i title.
export default function TourplanTable({ label, shows, corrections, selectedId, onSelect }) {
  const list = useRef(null);
  const groups = Map.groupBy(sortForReview(shows), (show) => kindsOf(show)[0] ?? 'new');

  // Skifter panelet show med ↑/↓, følger listen med, så det valgte show altid er synligt.
  useEffect(() => {
    list.current?.querySelector('tr[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  return (
    <div ref={list}>
      <Table label={label} headers={headers}>
        {[...groups].map(([kind, rows]) => (
          <Fragment key={kind}>
            <tr>
              <th colSpan={headers.length} scope="colgroup" className="border-b border-ink pt-4 pb-1 text-left text-label leading-none font-normal">
                {groupTitle[kind]} — {rows.length}
              </th>
            </tr>
            {rows.map((show) => (
              <tr
                key={show.id}
                aria-current={selectedId === show.id ? 'true' : undefined}
                onClick={() => onSelect(show)}
                className={`cursor-pointer normal-case ${selectedId === show.id ? 'bg-mint' : 'hover:bg-soft'}`}
              >
                <td>
                  <button
                    type="button"
                    aria-label={`Åbn ${fullDate(show)}, ${show.venue ?? 'show'}`}
                    aria-keyshortcuts="ArrowUp ArrowDown Enter"
                    onKeyDown={moveFocus}
                    className="cursor-pointer text-left"
                  >
                    {shortDate(show.startDate, show.endDate)} <span className="text-muted">{show.startDate.slice(0, 4)}</span>
                  </button>
                </td>
                <td>
                  <div className="max-w-48 truncate" title={place(show)}>
                    <span className="font-medium">{show.venue || '–'}</span>
                    {show.city && <span className="text-muted"> · {show.city}</span>}
                  </div>
                </td>
                {/* max-w-0 + w-full giver kolonnen resten af bredden, så teksten afkortes i stedet for at sprænge tabellen. */}
                <td className="w-full max-w-0">
                  <WhatChanged show={show} corrections={corrections.filter((c) => c.showId === show.id)} />
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </Table>
    </div>
  );
}
