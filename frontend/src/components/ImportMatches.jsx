import { dateText, place, weekday } from '../format.js';
import Field from './Field.jsx';
import { exclusionKey } from './ImportChanges.jsx';

// Row og ShowRef har samme felter, så én tekst beskriver både en række i filen og et eksisterende show.
const showText = (s) =>
  [`${weekday(s.startDate, s.endDate)} ${dateText(s.startDate, s.endDate)}`, s.timeText, place(s), s.systemoneName]
    .filter(Boolean)
    .join(' · ');

// Et afgjort match kan tages ud af runden som enhver anden række: som nyt show med rækkenummeret, som eksisterende
// show med dets id. Før valget findes der intet at tage ud.
export function matchItem(p, choice) {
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

export default function PossibleMatches({ possible, choices, onChoose, excluded, onToggle }) {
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
