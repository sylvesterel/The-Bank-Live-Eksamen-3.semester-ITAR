import { exclusionKey } from './ImportChanges.jsx';
import PeriodSelect from './PeriodSelect.jsx';

// Periode og ét flueben for alle viste rækker, så fx alle shows i 2028 tages ud af runden på én gang (006 US2).
// Kun de viste ændres; rækker uden for perioden beholder deres valg. Et show, der allerede sendes ikke ud, tages
// med igen på showsiden, ikke her.
export default function ImportFilter({ period, onPeriod, items, excluded, onExcluded }) {
  const keys = items.filter((i) => !i.show?.sendExcluded).map(exclusionKey);
  const all = keys.length > 0 && keys.every((key) => !excluded.has(key));

  function include(chosen) {
    const next = new Set(excluded);
    for (const key of keys) {
      if (chosen) next.delete(key);
      else next.add(key);
    }
    onExcluded(next);
  }

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
      <PeriodSelect from={period.from} to={period.to} onChange={onPeriod} className="min-w-48" />
      <label className="flex items-center gap-2 py-2.5 text-label">
        <input type="checkbox" checked={all} disabled={keys.length === 0} onChange={(event) => include(event.target.checked)} />
        Alle viste med i runden ({keys.length})
      </label>
      {keys.length === 0 && (
        <span className="py-2.5 text-muted normal-case">
          {items.length > 0
            ? 'De viste shows sendes allerede ikke ud.'
            : period.from || period.to
              ? 'Ingen shows i den valgte periode.'
              : 'Ingen shows at tage ud af runden.'}
        </span>
      )}
    </div>
  );
}
