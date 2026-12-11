import { dateText, dueText, place, weekday, who } from '../format.js';
import { answerLabel, missingAnswer } from './AnswerState.jsx';
import { showAnchor, StaffingState } from './StaffingShow.jsx';

// Svarene som tre tal, så en hel sommer kan overskues uden at folde noget ud (006 US1). En deaktiveret freelancer
// tæller ikke med, som i svar-matrixen.
function answerCounts(members) {
  const active = members.filter((m) => m.isActive);
  const count = (test) => active.filter(test).length;
  return [
    [answerLabel('accepted'), count((m) => m.state === 'accepted')],
    [answerLabel('declined'), count((m) => m.state === 'declined')],
    [missingAnswer.label, count((m) => missingAnswer.states.has(m.state))],
  ];
}

// Et show på bemandingen som én sammenfoldet række; foldet ud er det showets bemanding (children). <details> giver
// tastatur og skærmlæser gratis. open styres af siden, så "Fold alle ud" og et link til showet kan åbne den.
export default function StaffingRow({ show, open, onToggle, children }) {
  const approved = show.approvedAt ? `Godkendt ${dueText(show.approvedAt)} af ${who(show.approvedBy)}` : undefined;
  return (
    <details
      id={showAnchor(show.id)}
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="group scroll-mt-5 border-b border-soft last:border-b-0"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2 normal-case hover:bg-soft lg:grid lg:grid-cols-[1rem_15rem_5rem_minmax(0,1fr)_11rem_auto] [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
          ▶
        </span>
        <span className="font-medium whitespace-nowrap">
          {weekday(show.startDate, show.endDate)} {dateText(show.startDate, show.endDate)}
        </span>
        <span className="truncate">{show.timeText}</span>
        <span className="truncate" title={place(show)}>
          {show.venue}
          {show.city && <span className="text-muted"> · {show.city}</span>}
        </span>
        {/* Hvem der godkendte, er historik, ikke noget at handle på, så det ligger på mærket */}
        <span title={approved}>
          <StaffingState state={show.state} />
          {approved && <span className="sr-only">, {approved}</span>}
        </span>
        <span className="flex gap-x-3 whitespace-nowrap">
          {answerCounts(show.members).map(([label, n]) => (
            <span key={label} className={n === 0 ? 'text-muted' : ''}>
              <span className="font-medium">{n}</span> <span className="text-label uppercase">{label}</span>
            </span>
          ))}
        </span>
      </summary>
      <div className="px-5 pt-2 pb-5">{children}</div>
    </details>
  );
}
