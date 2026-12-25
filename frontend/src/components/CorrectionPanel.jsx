import { useEffect, useRef } from 'react';
import { dateText, weekday } from '../format.js';
import Button from './Button.jsx';
import CorrectionFields from './CorrectionFields.jsx';

// Arbejdsfladen med et åbent show: listen til venstre, panelet til højre. minmax(0,…) lader listen blive smallere,
// så dens lange celler afkortes i stedet for at skubbe panelet ud af skærmen.
export const splitColumns = 'lg:grid-cols-[minmax(0,1fr)_minmax(22rem,26rem)]';

function title(show) {
  const day = weekday(show.startDate, show.endDate);
  const date = dateText(show.startDate, show.endDate);
  return [day === 'Flere dage' ? date : `${day.slice(0, 3)} ${date}`, show.venue].filter(Boolean).join(' · ');
}

// Showet før eller efter id i listen; ved enderne bliver det stående.
export function neighbour(shows, id, delta) {
  const i = shows.findIndex((s) => s.id === id);
  return shows[Math.min(Math.max(i + delta, 0), shows.length - 1)]?.id ?? id;
}

// Esc lukker og ↑/↓ skifter show, uanset hvor fokus er (undtagen i et felt). Lyttes på hele siden, fordi hverken
// et ikke-modalt <dialog> eller sidepanelet selv får tasterne, når fokus står i listen.
function usePanelKeys(open, onClose, onMove) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') onClose();
      else if (onMove && ['ArrowUp', 'ArrowDown'].includes(event.key) && !event.target.closest('input, textarea, select')) {
        event.preventDefault();
        onMove(event.key === 'ArrowUp' ? -1 : 1);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, onMove]);
}

function Content({ show, onClose, onMove, ...fields }) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 normal-case">
          <h2 className="font-display text-2xl leading-tight font-semibold tracking-display">{title(show)}</h2>
          <span className="text-muted">{[show.artistName, show.setupName].filter(Boolean).join(' – ')}</span>
        </div>
        <div className="flex gap-2">
          {onMove && (
            <>
              <Button variant="ghost" size="sm" aria-label="Forrige show" aria-keyshortcuts="ArrowUp" onClick={() => onMove(-1)}>
                ↑
              </Button>
              <Button variant="ghost" size="sm" aria-label="Næste show" aria-keyshortcuts="ArrowDown" onClick={() => onMove(1)}>
                ↓
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" aria-keyshortcuts="Escape" onClick={onClose}>
            Luk
          </Button>
        </div>
      </header>
      <CorrectionFields key={show.id} show={show} {...fields} />
    </div>
  );
}

// Sidepanelet i en arbejdsflade: en kolonne ved siden af listen, ikke et lag over den, så listen altid kan
// ses og rulles. Det står sticky og ruller selv, hvis felterne er højere end skærmen. Højden er skærmen minus main's
// pb-20: ellers skubber sektionens bund panelets top ud af syne, når siden er rullet helt ned. Under lg står det over listen.
function Docked({ show, ...props }) {
  const ref = useRef(null);
  const returnFocus = useRef(null);
  const open = Boolean(show);

  useEffect(() => {
    if (open && !ref.current?.contains(document.activeElement)) returnFocus.current = document.activeElement;
    // Fokus i panelet forsvinder med det; så vender det tilbage til rækken, showet blev åbnet fra.
    if (!open && document.activeElement === document.body) returnFocus.current?.focus?.();
  }, [open, show?.id]);

  if (!show) return null;
  return (
    <aside
      ref={ref}
      aria-label={`Ret ${title(show)}`}
      className="order-first border-b border-ink p-7 lg:sticky lg:top-0 lg:order-none lg:max-h-[calc(100vh-5rem)] lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-l"
    >
      <Content show={show} {...props} />
    </aside>
  );
}

// direct: rettelsen skrives i SystemOne med det samme. readOnly: felterne kan kun læses.
// onMove(-1|1) skifter show; uden onMove vises pilene ikke. onSaved henter listen igen. Panelet er en kolonne i
// kalderens grid (brug splitColumns).
export default function CorrectionPanel({ corrections = [], checkup = false, ...props }) {
  usePanelKeys(Boolean(props.show), props.onClose, props.onMove);
  return <Docked corrections={corrections} checkup={checkup} {...props} />;
}
