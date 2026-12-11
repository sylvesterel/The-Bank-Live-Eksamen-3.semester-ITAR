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

// "Mangler svar" samler afventer og ledig uden svar, både i svar-matrixens filter og på bemandingens rækker (004)
export const missingAnswer = { label: 'Mangler svar', states: new Set(['awaiting', 'assumed']) };

export default function AnswerState({ state, quiet = false }) {
  const { label, look } = states[state];
  if (quiet && state === 'declined') return <Tag look="ready" glyph="✕">{label}</Tag>;
  return <Tag look={look}>{label}</Tag>;
}

// En freelancers svar på et show, som medarbejderne ser det: frist, begrundelse og hvem der registrerede et svar for
// freelanceren (003 FR-027). Uden member er freelanceren ikke spurgt.
// Et almindeligt "Kan" er det normale og får ingen tidslinje; den står kun, hvor den siger noget: et afslag, man skal
// handle på, eller et svar, en medarbejder registrerede. Tidspunktet ligger ellers i title, så listen ikke gentager det.
export function MemberAnswer({ member: m }) {
  const state = m?.state ?? 'unsent';
  const answered = m?.answeredAt && `${m.answeredBy ? `Registreret af ${m.answeredBy.name}` : 'Svaret'} ${dueText(m.answeredAt)}`;
  return (
    <span className="flex flex-col items-start gap-1" title={answered || undefined}>
      <span className="flex flex-wrap items-center gap-2">
        <AnswerState state={state} />
        {state === 'awaiting' && <span className="text-muted">Frist {dueText(m.dueAt)}</span>}
      </span>
      {m?.reason && <span className="whitespace-normal">"{m.reason}"</span>}
      {answered && (m.answeredBy || state === 'declined') && <span className="text-muted">{answered}</span>}
    </span>
  );
}

// Dobbeltbooket (006 FR-008): også på et show hos en anden artist på samme tid, uden et nej til nogen af dem. Stille,
// fordi det ikke nødvendigvis er en fejl (fx to korte jobs samme dag).
export function DoubleBooked({ alsoOn }) {
  if (!alsoOn?.length) return null;
  const others = alsoOn.join(', ');
  return (
    <span title={`Også på et show samtidig hos ${others}`}>
      <Tag look="ready" glyph="!">
        {/* Den anden artist står synligt, så det kan ses på en telefon uden title (006 US5) */}
        Dobbeltbooket · {others}
      </Tag>
    </span>
  );
}
