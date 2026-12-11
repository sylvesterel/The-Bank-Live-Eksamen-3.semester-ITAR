import { useState } from 'react';
import { dateText, dueText, place, weekday, who } from '../format.js';
import { answerLabel, missingAnswer } from './AnswerState.jsx';
import { quietLink } from './Button.jsx';
import { showAnchor, StaffingState } from './StaffingShow.jsx';

// Svarene som tal, så en hel sommer kan overskues uden at folde noget ud (006 US1). "Ikke spurgt" står med, så et
// show, der endnu ikke er sendt, ikke ligner et show uden folk. En deaktiveret freelancer tæller ikke med, som i
// svar-matrixen.
function answerCounts(members) {
  const active = members.filter((m) => m.isActive);
  const count = (test) => active.filter(test).length;
  return [
    [answerLabel('accepted'), count((m) => m.state === 'accepted')],
    [answerLabel('declined'), count((m) => m.state === 'declined')],
    [missingAnswer.label, count((m) => missingAnswer.states.has(m.state))],
    [answerLabel('unsent'), count((m) => m.state === 'unsent')],
  ];
}

// Et show på bemandingen som én sammenfoldet række; foldet ud er det showets bemanding (children). <details> giver
// tastatur og skærmlæser gratis. open styres af listen, så "Fold alle ud" og et link til showet kan åbne den.
function StaffingRow({ show, open, onToggle, children }) {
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

// De viste shows som rækker. Et linket show (linked) foldes ud én gang per link, så det stadig kan foldes sammen
// bagefter. children giver et shows bemanding.
export function StaffingRows({ shows, linked, children }) {
  const [open, setOpen] = useState(new Set());
  const [opened, setOpened] = useState(null);
  if (linked && opened !== linked) {
    setOpened(linked);
    setOpen(new Set(open).add(linked));
  }
  // Browseren melder også de ændringer, listen selv har lavet; de ændrer intet
  const toggle = (id, isOpen) =>
    setOpen((current) => {
      if (current.has(id) === isOpen) return current;
      const next = new Set(current);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  const allOpen = shows.every((s) => open.has(s.id));

  return (
    <>
      <button type="button" className={`self-end ${quietLink}`} onClick={() => setOpen(allOpen ? new Set() : new Set(shows.map((s) => s.id)))}>
        {allOpen ? 'Fold alle sammen' : 'Fold alle ud'}
      </button>
      <div className="border border-ink bg-paper">
        {shows.map((show) => (
          <StaffingRow key={show.id} show={show} open={open.has(show.id)} onToggle={(isOpen) => toggle(show.id, isOpen)}>
            {children(show)}
          </StaffingRow>
        ))}
      </div>
    </>
  );
}
