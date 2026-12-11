import { dateText, dueText, place, weekday } from '../format.js';
import Tag from './Tag.jsx';

// Et show, freelanceren endnu ikke har svaret på. "Ledig efter fristen" er medarbejdernes sprog; freelanceren kan
// stadig svare, så for dem er showet bare ubesvaret.
export const needsAnswer = (show) => !show.cancelled && (show.state === 'awaiting' || show.state === 'assumed');

// Har alle ubesvarede shows samme frist (typisk én mail, én runde), står den én gang over listen i stedet for på
// hvert kort. Ét ubesvaret show eller forskellige frister står stadig på kortet.
export function sharedDue(shows) {
  const open = shows.filter(needsAnswer);
  const dues = new Set(open.map((s) => (s.state === 'awaiting' ? dueText(s.dueAt) : null)));
  return open.length > 1 && dues.size === 1 && !dues.has(null) ? [...dues][0] : null;
}

function Due({ show, dueAbove }) {
  if (show.cancelled) return <span className="self-start"><Tag look="idle">Aflyst</Tag></span>;
  if (show.state === 'assumed') return <span className="font-medium">Fristen er udløbet – du kan stadig svare</span>;
  if (show.state === 'awaiting' && !dueAbove) return <span className="font-medium">Svar senest {dueText(show.dueAt)}</span>;
  return null;
}

// Ubesvaret er et show enten nyt for freelanceren eller spurgt igen, fordi det er ændret (003 FR-012); så står det
// som mærker fra API'et (fx "Ny dato", "Ændret dag"), og hvad der er ændret siden sidst, så "Kan ikke" kan gives på
// grund af ændringen.
function News({ show }) {
  if (!needsAnswer(show)) return null;
  const isNew = !show.changes;
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="flex flex-wrap gap-1.5">
        {show.tags.map((t) => (
          <Tag key={t.key} look={isNew ? 'waiting' : 'ready'} glyph={isNew ? '+' : '!'}>
            {t.label}
          </Tag>
        ))}
        {!isNew && <span className="text-label text-muted uppercase">Svar igen</span>}
      </span>
      {show.changes?.map((c) => (
        <span key={c.field}>
          {c.label}: <s className="text-muted">{c.from ?? '–'}</s> <span aria-hidden="true">→</span>
          <span className="sr-only">ændret til</span> <span className="font-medium">{c.to ?? '–'}</span>
        </span>
      ))}
    </div>
  );
}

// Ét show, som freelanceren ser det, både i mailens link og på "Mine shows". Et kort, så det kan læses på en telefon
// uden at rulle til siden; fra md står kortets dele i kolonner, så en liste af kort læses som rækker.
// children er svaret: valget i linket, status og valg på "Mine shows". dueAbove: fristen står over listen (sharedDue).
// Sted, artist og rolle er det, freelanceren skal tage stilling til; sætlængde, scene og noter er småt til sidst.
export default function FreelancerShow({ show: s, dueAbove = false, children }) {
  // Noter og scene gentager ofte bare stedets navn fra importen, og så siger de intet nyt
  const details = [s.setLength, s.stage, s.notes].filter((d) => d && d !== s.venue).join(' · ');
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
        <News show={s} />
        <span className="text-lead font-medium">{place(s)}</span>
        <span>
          {s.artist.name} · {s.setupName} · <span className="sr-only">din rolle: </span>
          {s.relation}
        </span>
        {details && <span className="text-muted">{details}</span>}
      </div>
      <div className="flex flex-col items-stretch gap-3">
        <Due show={s} dueAbove={dueAbove} />
        {children}
      </div>
    </article>
  );
}
