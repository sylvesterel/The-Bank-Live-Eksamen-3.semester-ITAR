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
      return `Trin ${i + 1} godkendt: ${steps[i]?.label ?? entry.step}`;
    }
    case 'released':
      return `${entry.artist?.name} sendt videre`;
    case 'production':
      return `${entry.artist?.name} sendt til produktion`;
    default:
      return `Runden blev ${outcomes[entry.outcome] ?? 'lukket'}`;
  }
}

// Hvem gjorde hvad hvornår i runden (004 FR-004), ældste først. Uden by skete det af sig selv (fx mandagens åbning).
export default function RoundTimeline({ round }) {
  if (round.history.timeline.length === 0) return null;
  return (
    <Section title="Tidslinje">
      <ol className="flex flex-col normal-case">
        {round.history.timeline.map((entry, i) => (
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
    </Section>
  );
}
