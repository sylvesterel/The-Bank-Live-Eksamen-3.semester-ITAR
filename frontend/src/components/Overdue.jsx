import { dueText } from '../format.js';

// En frist som tekst. Kun en overskredet frist kræver handling og får derfor alert-farven.
export default function Overdue({ at, overdue, className = '' }) {
  if (!overdue) return dueText(at);
  return <span className={`bg-alert px-1.5 py-0.5 text-ink ${className}`}>Overskredet · {dueText(at)}</span>;
}
