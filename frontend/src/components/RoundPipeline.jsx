import { Link } from 'react-router';
import { dueText } from '../format.js';

// Kun til mini-visningen i Opgaver, hvor opgaven kender det aktive trin, men ikke trinenes labels.
const steps = [
  ['upload', 'Upload udtræk'],
  ['review', 'Gennemgå ændringer'],
  ['corrections', 'Ret i SystemOne'],
  ['send', 'Send til agenter'],
  ['checkups', 'Agenternes tjek-up'],
  ['agentCorrections', 'Agentrettelser'],
];

const DAY_MS = 86_400_000;

// ISO-ugen afgøres af ugens torsdag; uge 1 er ugen med årets første torsdag.
export function weekText(round) {
  const thursday = new Date(`${round.weekStart}T00:00:00Z`).getTime() + 3 * DAY_MS;
  const jan4 = new Date(Date.UTC(new Date(thursday).getUTCFullYear(), 0, 4));
  const firstThursday = jan4.getTime() + (3 - ((jan4.getUTCDay() + 6) % 7)) * DAY_MS;
  return `uge ${1 + Math.round((thursday - firstThursday) / (7 * DAY_MS))}`;
}

const outcomes = { done: 'afsluttet', up_to_date: 'ajourført', skipped: 'sprunget over' };

// "Runden for uge 48 blev ajourført." Bruges, når ingen runde er åben.
export const outcomeText = (round) => `Runden for ${weekText(round)} blev ${outcomes[round.outcome] ?? 'lukket'}.`;

const looks = {
  done: { glyph: '■', text: 'godkendt', className: 'bg-mint' },
  active: { glyph: '▶', text: 'aktivt', className: 'bg-ink text-paper' },
  locked: { glyph: '○', text: 'låst', className: 'bg-paper text-muted' },
};

function StepLine({ step }) {
  if (step.status === 'done') {
    return (
      <span>
        Godkendt{step.approvedBy && ` af ${step.approvedBy.name}`}
        {step.approvedAt && `, ${dueText(step.approvedAt)}`}
      </span>
    );
  }
  if (step.status === 'locked') return null;
  return (
    <>
      {step.dueAt && (
        // Kun fristen får alert-farven, fordi det er den, der kræver handling.
        <span className={step.overdue ? 'self-start bg-alert px-1 text-ink' : undefined}>
          {step.overdue ? 'Overskredet' : 'Frist'} {dueText(step.dueAt)}
        </span>
      )}
      {step.blockers.map((blocker) => (
        <span key={blocker} className="opacity-70">
          {blocker}
        </span>
      ))}
    </>
  );
}

// stepHref gør trinene til links, så man på /runde kan åbne et trins arbejdsflade; current er det viste trin.
export default function RoundPipeline({ round, stepHref, current }) {
  return (
    <ol aria-label="Rundens trin" className="grid grid-cols-2 gap-px border border-ink bg-ink md:grid-cols-3 xl:grid-cols-6">
      {round.steps.map((step, i) => {
        const look = looks[step.status];
        const Cell = stepHref ? Link : 'div';
        return (
          <li key={step.key} className="flex">
            <Cell
              {...(stepHref && { to: stepHref(step.key) })}
              aria-current={current === step.key ? 'step' : undefined}
              className={`flex flex-1 flex-col gap-1 p-3 ${look.className} ${stepHref ? 'hover:underline' : ''}`}
            >
              <span className="text-label">
                <span aria-hidden="true">{look.glyph} </span>
                {String(i + 1).padStart(2, '0')}
                <span className="sr-only"> ({look.text})</span>
              </span>
              <span className={`font-medium normal-case ${current === step.key ? 'underline underline-offset-4' : ''}`}>
                {step.label}
              </span>
              <span className="flex flex-col gap-0.5 text-label normal-case">
                <StepLine step={step} />
              </span>
            </Cell>
          </li>
        );
      })}
    </ol>
  );
}

// activeStep er trinnets nøgle eller nummer (1–6).
export function MiniPipeline({ activeStep }) {
  const active = typeof activeStep === 'number' ? activeStep - 1 : steps.findIndex(([key]) => key === activeStep);
  if (!steps[active]) return null;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="flex gap-0.5">
        {steps.map(([key], i) => (
          <span
            key={key}
            className={`size-2 border ${i < active ? 'border-ink bg-mint' : i === active ? 'border-ink bg-ink' : 'border-dashed border-muted'}`}
          />
        ))}
      </span>
      <span className="normal-case">
        Trin {active + 1} af 6: {steps[active][1]}
      </span>
    </span>
  );
}
