import { dueText } from '../../format.js';

// Form og tekst, ikke kun farve: fyldt mint = godt, ink-kant = kræver gennemsyn, stiplet = venter.
// Ingen status er alert, fordi en ventende artist ikke er en fejl.
const states = {
  pending: { label: 'Afventer', glyph: '○', className: 'border border-dashed border-ink' },
  hasCorrections: { label: 'Har rettelser', glyph: '□', className: 'border border-ink' },
  approved: { label: 'Godkendt', glyph: '■', className: 'bg-mint' },
  sent: { label: 'Sendt', glyph: '○', className: 'border border-dashed border-ink' },
  checked: { label: 'Tjekket', glyph: '■', className: 'bg-mint' },
};

export default function ArtistState({ state }) {
  const look = states[state];
  if (!look) return null;
  return (
    <span className={`px-1.5 py-0.5 text-label whitespace-nowrap ${look.className}`}>
      <span aria-hidden="true">{look.glyph} </span>
      {look.label}
    </span>
  );
}

const countLabels = [
  ['new', 'ny', 'nye'],
  ['changed', 'ændret', 'ændrede'],
  ['missing', 'mangler', 'mangler'],
  ['returned', 'tilbage', 'tilbage'],
];

export const changeCount = (counts) => countLabels.reduce((sum, [key]) => sum + (counts[key] ?? 0), 0);

export const countsText = (counts) =>
  countLabels
    .filter(([key]) => counts[key] > 0)
    .map(([key, one, many]) => `${counts[key]} ${counts[key] === 1 ? one : many}`)
    .join(' · ');

// Kun en overskredet frist kræver handling og får derfor alert-farven; en tjekket artist venter ikke på noget.
export function CheckupDue({ artist: a }) {
  if (!a.checkupDueAt) return null;
  return a.checkupOverdue && a.state !== 'checked' ? (
    <span className="bg-alert px-1.5 py-0.5 text-ink">Overskredet · {dueText(a.checkupDueAt)}</span>
  ) : (
    dueText(a.checkupDueAt)
  );
}
