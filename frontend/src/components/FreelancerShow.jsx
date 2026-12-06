import { dateText, dueText, place, weekday } from '../format.js';
import Tag from './Tag.jsx';

// Et show, freelanceren endnu ikke har svaret på. "Ledig efter fristen" er medarbejdernes sprog; freelanceren kan
// stadig svare, så for dem er showet bare ubesvaret.
export const needsAnswer = (show) => !show.cancelled && (show.state === 'awaiting' || show.state === 'assumed');

function Due({ show }) {
  if (show.cancelled) return <Tag look="idle">Aflyst</Tag>;
  if (show.state === 'assumed') return <span className="font-medium">Fristen er udløbet – du kan stadig svare</span>;
  if (show.state === 'awaiting') return <span className="font-medium">Svar senest {dueText(show.dueAt)}</span>;
  return null;
}

// Ét show, som freelanceren ser det, både i mailens link og på "Mine shows". Et kort, så det kan læses på en telefon
// uden at rulle til siden; fra md står kortets dele i kolonner, så en liste af kort læses som rækker.
// children er svaret: valget i linket, status og valg på "Mine shows".
export default function FreelancerShow({ show: s, children }) {
  const details = [s.setLength, s.stage, s.notes].filter(Boolean).join(' · ');
  return (
    <article
      aria-label={`${dateText(s.startDate, s.endDate)} ${place(s)}`}
      className={`flex flex-col gap-4 border border-ink bg-paper p-4 normal-case md:grid md:grid-cols-[9rem_1fr_minmax(16rem,22rem)] md:gap-6 ${s.cancelled ? 'text-muted' : ''}`}
    >
      <div className="flex items-baseline gap-3 md:flex-col md:gap-1">
        <span className="text-label tracking-wider text-muted uppercase">{weekday(s.startDate, s.endDate)}</span>
        <span className="font-display text-2xl font-semibold tracking-display">{dateText(s.startDate, s.endDate)}</span>
        {s.timeText && <span>{s.timeText}</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-lead font-medium">{place(s)}</span>
        {details && <span className="text-muted">{details}</span>}
        <span>
          {s.artist.name} · {s.setupName}
        </span>
        <span>
          <span className="text-label tracking-wider text-muted uppercase">Din rolle </span>
          {s.relation}
        </span>
      </div>
      <div className="flex flex-col items-stretch gap-3">
        <Due show={s} />
        {children}
      </div>
    </article>
  );
}
