import { Link } from 'react-router';
import { changeKinds } from '../../showFields.js';
import Overdue from '../Overdue.jsx';

// Form og tekst, ikke kun farve: fyldt mint = godt, ink-kant = klar til næste skridt, stiplet = venter.
// Ingen status er alert, fordi en ventende artist ikke er en fejl. Efter agenten går hver artist sin egen vej:
// tjekket → sendt videre (Ret i SystemOne eller Klar til produktion) → sendt til produktion (003 FR-021).
const states = {
  pending: { label: 'Afventer', glyph: '○', className: 'border border-dashed border-ink' },
  approved: { label: 'Godkendt', glyph: '■', className: 'bg-mint' },
  sent: { label: 'Afventer agent', glyph: '○', className: 'border border-dashed border-ink' },
  checked: { label: 'Tjekket', glyph: '□', className: 'border border-ink' },
  corrections: { label: 'Ret i SystemOne', glyph: '○', className: 'border border-dashed border-ink' },
  ready: { label: 'Klar til produktion', glyph: '□', className: 'border border-ink' },
  production: { label: 'Sendt til produktion', glyph: '■', className: 'bg-mint' },
};

// Agenten har godkendt, så tjek-up'en venter ikke længere på noget.
export const isChecked = (artist) => ['checked', 'corrections', 'ready', 'production'].includes(artist.state);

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

const kindKeys = Object.keys(changeKinds);

export const changeCount = (counts) => kindKeys.reduce((sum, key) => sum + (counts[key] ?? 0), 0);

export const countsText = (counts) =>
  kindKeys
    .filter((key) => counts[key] > 0)
    .map((key) => `${counts[key]} ${counts[key] === 1 ? changeKinds[key].one : changeKinds[key].many}`)
    .join(' · ');

// En tjekket artist venter ikke på noget, så dens frist er aldrig overskredet.
export function CheckupDue({ artist: a }) {
  if (!a.checkupDueAt) return null;
  return <Overdue at={a.checkupDueAt} overdue={a.checkupOverdue && !isChecked(a)} />;
}

// Uden agent sendes tjek-up'en ikke til nogen; koordinatoren vælger en agent, som så får mailen.
export function MissingAgent({ artistId }) {
  return (
    <Link to={`/artister/${artistId}/rediger`} className="border border-dashed border-ink px-1.5 py-0.5 text-label whitespace-nowrap hover:bg-mint">
      <span aria-hidden="true">○ </span>Uden agent · vælg agent <span aria-hidden="true">→</span>
    </Link>
  );
}
