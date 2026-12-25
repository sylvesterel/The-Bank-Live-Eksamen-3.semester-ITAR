import { Link, useLocation } from 'react-router';
import { changeKinds } from '../../showFields.js';
import { roundName } from '../../useMode.js';
import Overdue from '../Overdue.jsx';
import Tag from '../Tag.jsx';

// Ingen status er alert, fordi en ventende artist ikke er en fejl. Efter agenten går hver artist sin egen vej:
// tjekket → sendt videre (Ret i SystemOne eller Klar til produktion) → sendt til produktion (003 FR-021).
const states = {
  pending: { label: 'Afventer', look: 'waiting' },
  approved: { label: 'Godkendt', look: 'done' },
  sent: { label: 'Afventer agent', look: 'waiting' },
  checked: { label: 'Tjekket', look: 'ready' },
  corrections: { label: 'Ret i SystemOne', look: 'waiting' },
  ready: { label: 'Klar til produktion', look: 'ready' },
  production: { label: 'Sendt til produktion', look: 'done' },
};

// I en automatisk runde er agentens rettelser det eneste, der kan holde en godkendt artist tilbage.
const waitsForAdmin = { label: 'Afventer administrator', look: 'waiting' };
const automaticStates = { ...states, checked: waitsForAdmin, corrections: waitsForAdmin };

// Agenten har godkendt, så tjek-up'en venter ikke længere på noget.
export const isChecked = (artist) => ['checked', 'corrections', 'ready', 'production'].includes(artist.state);

export default function ArtistState({ state, automatic = false }) {
  const look = (automatic ? automaticStates : states)[state];
  return look ? <Tag look={look.look}>{look.label}</Tag> : null;
}

const kindKeys = Object.keys(changeKinds);

export const changeCount = (counts) => kindKeys.reduce((sum, key) => sum + (counts[key] ?? 0), 0);

export const countsText = (counts) =>
  kindKeys
    .filter((key) => counts[key] > 0)
    .map((key) => `${counts[key]} ${counts[key] === 1 ? changeKinds[key].one : changeKinds[key].many}`)
    .join(' · ');

// En tjekket artist venter ikke på noget, så dens frist siger ikke længere noget og udelades.
export function CheckupDue({ artist: a }) {
  if (!a.checkupDueAt || isChecked(a)) return null;
  return <Overdue at={a.checkupDueAt} overdue={a.checkupOverdue} />;
}

// Tilbage til samme trin i runden, når man har været væk for at vælge en person eller se bemandingen.
export function useRoundFrom(round) {
  const { pathname, search } = useLocation();
  return [pathname + search, roundName(round.automatic)];
}

// Uden agent eller produktionsansvarlig går arbejdet ikke til nogen. Koordinatoren vælger en, og redigeringen sender
// tilbage til runden bagefter.
export function MissingPerson({ round, artistId, role }) {
  return (
    <Link to={`/artister/${artistId}/rediger`} state={{ from: useRoundFrom(round) }} className="hover:[&>span]:bg-mint">
      <Tag look="waiting">
        Uden {role} · vælg <span aria-hidden="true">→</span>
      </Tag>
    </Link>
  );
}

export const MissingAgent = ({ round, artistId }) => <MissingPerson round={round} artistId={artistId} role="agent" />;
