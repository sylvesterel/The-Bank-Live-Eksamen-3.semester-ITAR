import { dueText } from '../format.js';

// En frist som tekst. Kun en overskredet frist kræver handling og får derfor alert-farven, som et mærke foran teksten
// og ikke som en flade: en liste med mange overskredne frister bliver ellers en rød mur, hvor intet skiller sig ud.
export default function Overdue({ at, overdue, className = '' }) {
  if (!overdue) return dueText(at);
  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      <span aria-hidden="true" className="size-2 shrink-0 bg-alert" />
      Overskredet · {dueText(at)}
    </span>
  );
}
