import { Link } from 'react-router';
import { dueText } from '../../format.js';

// Form og tekst, ikke kun farve: fyldt mint = godt, ink-kant = kræver gennemsyn, stiplet = venter.
// Ingen status er alert, fordi en ventende artist ikke er en fejl.
const states = {
  pending: { label: 'Afventer', glyph: '○', className: 'border border-dashed border-ink' },
  hasCorrections: { label: 'Venter på SystemOne', glyph: '□', className: 'border border-ink' },
  approved: { label: 'Godkendt', glyph: '■', className: 'bg-mint' },
  sent: { label: 'Sendt', glyph: '○', className: 'border border-dashed border-ink' },
  checked: { label: 'Tjekket', glyph: '■', className: 'bg-mint' },
  released: { label: 'Sendt videre', glyph: '■', className: 'bg-mint' },
};

// Agenten har godkendt, så tjek-up'en venter ikke længere på noget.
export const isChecked = (artist) => artist.state === 'checked' || artist.state === 'released';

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
  return a.checkupOverdue && !isChecked(a) ? (
    <span className="bg-alert px-1.5 py-0.5 text-ink">Overskredet · {dueText(a.checkupDueAt)}</span>
  ) : (
    dueText(a.checkupDueAt)
  );
}

// Uden agent sendes tjek-up'en ikke til nogen; koordinatoren vælger en agent, som så får mailen.
export function MissingAgent({ artistId }) {
  return (
    <Link to={`/artister/${artistId}/rediger`} className="border border-dashed border-ink px-1.5 py-0.5 text-label whitespace-nowrap hover:bg-mint">
      <span aria-hidden="true">○ </span>Uden agent · vælg agent <span aria-hidden="true">→</span>
    </Link>
  );
}
