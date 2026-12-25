import { dateText, plural, weekday } from '../../format.js';
import { syncText } from './SyncStep.jsx';

function openingText({ nextRoundOn, intervalWeeks }) {
  if (!nextRoundOn) return 'Ingen runde er åben';
  const often = intervalWeeks === 1 ? 'hver uge' : `hver ${intervalWeeks}. uge`;
  return `Næste runde åbner ${weekday(nextRoundOn).toLowerCase()} ${dateText(nextRoundOn)} (${often})`;
}

// Hvad der er samlet, mens ingen runde venter på koordinatoren. Samme på runden og Overblik; children er handlingerne.
export default function AutomationStatus({ automation, children }) {
  const { waiting } = automation;
  return (
    <div className="flex flex-col gap-5">
      <p className="font-display text-2xl leading-tight font-semibold tracking-display normal-case">{openingText(automation)}</p>
      {waiting.changes === 0 ? (
        <p className="max-w-prose leading-relaxed normal-case">Ingen ændringer venter. Er der stadig ingen til den tid, lukker runden sig selv.</p>
      ) : (
        <dl aria-label="Samlet til næste runde" className="flex flex-wrap gap-y-5">
          {[
            ['Ændringer samlet', waiting.changes],
            ['Shows', waiting.shows],
            ['Artister', waiting.artists],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 border-l border-ink px-5 first:border-l-0 first:pl-0">
              <dt className="text-label text-muted">{label}</dt>
              <dd className="font-display text-5xl font-semibold tracking-display">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {/* Alert, fordi agenten ikke når at se ændringen, hvis runden får lov at vente */}
      {waiting.urgent > 0 && (
        <p className="flex max-w-prose items-baseline gap-2 leading-relaxed normal-case">
          <span aria-hidden="true" className="size-2 shrink-0 bg-alert" />
          <span>
            <strong className="font-medium">{plural(waiting.urgent, 'show', 'shows')} spiller før næste runde.</strong> Åbn runden nu, hvis
            agenterne skal nå at se {waiting.urgent === 1 ? 'det' : 'dem'}.
          </span>
        </p>
      )}
      {children}
      <p className="text-muted normal-case">{syncText(automation)}</p>
    </div>
  );
}
