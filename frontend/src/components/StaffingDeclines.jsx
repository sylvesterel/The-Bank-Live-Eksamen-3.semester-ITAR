import { dateText, dueText, place } from '../format.js';
import Button, { textLink } from './Button.jsx';
import Section from './Section.jsx';
import { showAnchor } from './StaffingShow.jsx';

// Afvisningerne kræver en afløser, så de står øverst med vej til showet. "Markér som set" sender præcis de viste, så en
// afvisning, der kom imens, ikke forsvinder uset (FR-019).
export default function StaffingDeclines({ declines, onSeen }) {
  if (declines.length === 0) return null;
  return (
    <Section title="Nye afvisninger">
      <ul className="flex flex-col gap-2 normal-case">
        {declines.map((d) => (
          <li key={`${d.showId}-${d.freelancerId}-${d.answeredAt}`}>
            <span className="font-medium">{d.name}</span> kan ikke{' '}
            <a href={`#${showAnchor(d.showId)}`} className={textLink}>
              {dateText(d.startDate, d.endDate)}, {place(d)}
            </a>
            : "{d.reason}"<span className="text-muted"> · {dueText(d.answeredAt)}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="self-start" onClick={onSeen}>
        Markér som set <span aria-hidden="true">✓</span>
      </Button>
    </Section>
  );
}
