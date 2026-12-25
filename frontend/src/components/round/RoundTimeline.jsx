import { atText } from '../../format.js';
import { outcomes } from '../RoundPipeline.jsx';
import Section from '../Section.jsx';

// Trinenes navne og numre kommer fra rundens egne trin, så de kun er defineret på serveren.
function entryText(entry, steps) {
  switch (entry.kind) {
    case 'opened':
      return 'Runden åbnede';
    case 'step': {
      const i = steps.findIndex((s) => s.key === entry.step);
      return `Trin ${i + 1} ${steps[i]?.auto ? 'udført' : 'godkendt'}: ${steps[i]?.label ?? entry.step}`;
    }
    case 'released':
      return `${entry.artist?.name} sendt videre`;
    case 'production':
      return `${entry.artist?.name} sendt til produktion`;
    default:
      return `Runden blev ${outcomes[entry.outcome] ?? 'lukket'}`;
  }
}

// Få hændelser står åbne; en lang tidslinje foldes sammen, så den ikke skubber resten af runden væk.
const OPEN_UP_TO = 10;

// Hvem gjorde hvad hvornår i runden (004 FR-004), ældste først. Uden by skete det af sig selv (fx mandagens åbning).
export default function RoundTimeline({ round }) {
  const { timeline } = round.history;
  if (timeline.length === 0) return null;
  return (
    <Section label="Tidslinje">
      <details open={timeline.length <= OPEN_UP_TO} className="group">
        <summary className="flex cursor-pointer items-baseline gap-3">
          <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
            ▸
          </span>
          <h2 className="font-display text-2xl font-semibold tracking-display normal-case">Tidslinje</h2>
          <span className="text-muted normal-case">{timeline.length} hændelser</span>
        </summary>
        <ol className="mt-5 flex flex-col normal-case">
          {timeline.map((entry, i) => (
            <li key={i} className="grid gap-x-5 gap-y-1 border-b border-soft py-2 sm:grid-cols-[200px_1fr]">
              <span className="text-muted">{atText(entry.at)}</span>
              <span className="flex flex-col gap-1">
                <span>
                  <span className="font-medium">{entryText(entry, round.steps)}</span>
                  {entry.by && <span className="text-muted"> af {entry.by.name}</span>}
                </span>
                {entry.note && <span className="max-w-prose text-muted">"{entry.note}"</span>}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </Section>
  );
}
