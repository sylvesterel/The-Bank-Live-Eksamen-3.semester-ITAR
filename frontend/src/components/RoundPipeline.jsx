import { Link } from 'react-router';
import { dueText } from '../format.js';
import Overdue from './Overdue.jsx';

const DAY_MS = 86_400_000;

// ISO-ugen afgøres af ugens torsdag; uge 1 er ugen med årets første torsdag.
export function weekText(round) {
  const thursday = new Date(`${round.weekStart}T00:00:00Z`).getTime() + 3 * DAY_MS;
  const jan4 = new Date(Date.UTC(new Date(thursday).getUTCFullYear(), 0, 4));
  const firstThursday = jan4.getTime() + (3 - ((jan4.getUTCDay() + 6) % 7)) * DAY_MS;
  return `uge ${1 + Math.round((thursday - firstThursday) / (7 * DAY_MS))}`;
}

// "Ikke løst": sendt, men ikke færdig, da næste uges runde åbnede; resten fortsatte i den (003 FR-023)
export const outcomes = { done: 'afsluttet', up_to_date: 'ajourført', skipped: 'sprunget over', unresolved: 'ikke løst' };

// "Runden for uge 48 blev ajourført." Bruges, når ingen runde er åben.
export const outcomeText = (round) => `Runden for ${weekText(round)} blev ${outcomes[round.outcome] ?? 'lukket'}.`;

const looks = {
  done: { glyph: '■', text: 'godkendt', className: 'bg-mint' },
  active: { glyph: '▶', text: 'aktivt', className: 'bg-ink text-paper' },
  locked: { glyph: '○', text: 'låst', className: 'bg-paper text-muted' },
};

// Hvem der godkendte, står ved hover og i en lukket rundes tidslinje; i cellen ville det gentage sig ved hvert trin
// og gøre rækken høj.
const approvalText = (step) =>
  `${step.auto ? 'Udført automatisk' : `Godkendt${step.approvedBy ? ` af ${step.approvedBy.name}` : ''}`}${step.approvedAt ? `, ${dueText(step.approvedAt)}` : ''}`;

function StepLine({ step }) {
  if (step.status === 'done') return <span className="sr-only">{approvalText(step)}</span>;
  // Blockers står under "Næste skridt" og ved trinnets knap, så pipelinen forbliver én kompakt række.
  if (step.status === 'locked' || !step.dueAt) return null;
  if (step.overdue) return <Overdue at={step.dueAt} overdue className="self-start" />;
  return <span>Frist {dueText(step.dueAt)}</span>;
}

// Det sidste trin fylder rækken ud i to og fire kolonner, så hullet efter det ikke står sort. En automatisk runde har
// fem trin, en manuel syv.
const grids = {
  5: { list: 'md:grid-cols-5', item: 'last:col-span-2 md:last:col-span-1' },
  7: { list: 'md:grid-cols-4 lg:grid-cols-7', item: 'last:col-span-2 lg:last:col-span-1' },
};

// stepHref gør trinene til links, så man på /runde kan åbne et trins arbejdsflade; current er det viste trin.
export default function RoundPipeline({ round, stepHref, current }) {
  const grid = grids[round.steps.length] ?? grids[7];
  return (
    <ol aria-label="Rundens trin" className={`grid grid-cols-2 gap-px border border-ink bg-ink ${grid.list}`}>
      {round.steps.map((step, i) => {
        const look = looks[step.status];
        const Cell = stepHref ? Link : 'div';
        return (
          <li key={step.key} className={`flex ${grid.item}`}>
            <Cell
              {...(stepHref && { to: stepHref(step.key) })}
              title={step.status === 'done' ? approvalText(step) : undefined}
              aria-current={current === step.key ? 'step' : undefined}
              className={`flex flex-1 flex-col gap-1 p-3 ${look.className} ${stepHref ? 'hover:underline' : ''}`}
            >
              <span className="text-label">
                <span className="whitespace-nowrap">
                  <span aria-hidden="true">{look.glyph} </span>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="sr-only"> ({step.auto && step.status === 'done' ? 'udført' : look.text})</span>
                {step.auto && (
                  <span title="Sker af sig selv" className="ml-2 inline-block px-1 outline outline-current">
                    auto
                  </span>
                )}
              </span>
              <span className={`font-medium normal-case hyphens-auto ${current === step.key ? 'underline underline-offset-4' : ''}`}>
                {step.label}
              </span>
              <span className="flex flex-col text-label normal-case">
                <StepLine step={step} />
              </span>
            </Cell>
          </li>
        );
      })}
    </ol>
  );
}

// activeStep kommer fra serveren med navn, nummer og antal trin, så trinene kun er defineret dér.
export function MiniPipeline({ activeStep }) {
  if (!activeStep) return null;
  const { number, of, label } = activeStep;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-0.5">
        {Array.from({ length: of }, (_, i) => (
          <span
            key={i}
            className={`size-2 border ${i + 1 < number ? 'border-ink bg-mint' : i + 1 === number ? 'border-ink bg-ink' : 'border-dashed border-muted'}`}
          />
        ))}
      </span>
      <span className="normal-case">
        Trin {number} af {of}: {label}
      </span>
    </span>
  );
}
