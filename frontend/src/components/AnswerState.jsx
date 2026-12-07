import { dueText } from '../format.js';
import Tag from './Tag.jsx';

// "Kan ikke" kræver en afløser hos medarbejderne og er derfor handling; hos freelanceren selv er den bare et svar (quiet).
const states = {
  unsent: { label: 'Ikke spurgt', look: 'idle' },
  awaiting: { label: 'Afventer svar', look: 'waiting' },
  accepted: { label: 'Kan', look: 'done' },
  declined: { label: 'Kan ikke', look: 'action' },
  assumed: { label: 'Ledig (intet svar)', look: 'ready' },
};

// Svarenes navne står kun her, så filtre og mærker siger det samme
export const answerLabel = (state) => states[state].label;

export default function AnswerState({ state, quiet = false }) {
  const { label, look } = states[state];
  if (quiet && state === 'declined') return <Tag look="ready" glyph="✕">{label}</Tag>;
  return <Tag look={look}>{label}</Tag>;
}

// En freelancers svar på et show, som medarbejderne ser det: frist, begrundelse og hvem der registrerede et svar for
// freelanceren (003 FR-027). Uden member er freelanceren ikke spurgt.
export function MemberAnswer({ member: m }) {
  const state = m?.state ?? 'unsent';
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-2">
        <AnswerState state={state} />
        {state === 'awaiting' && <span className="text-muted">Frist {dueText(m.dueAt)}</span>}
      </span>
      {m?.reason && <span className="whitespace-normal">"{m.reason}"</span>}
      {m?.answeredAt && (
        <span className="text-muted">
          {m.answeredBy ? `Registreret af ${m.answeredBy.name}` : 'Svaret'} {dueText(m.answeredAt)}
        </span>
      )}
    </span>
  );
}
