import { useState } from 'react';
import { api } from '../api.js';
import { dueText } from '../format.js';
import Button, { actionLink } from './Button.jsx';

const person = (m) => `${m.name} · ${m.relation}`;

// Hvordan showet afviger fra setuppet, og knappen der opdaterer det. Står både på showsiden og i bemandingen (003 FR-030).
// En ny freelancerliste ændrer kun setuppet, så forskellen vises roligt (den kræver ikke handling nu). Et manuelt ændret
// show afviger med vilje: artistens masseopdatering springer det over, og her kan det kun overrules med en bekræftelse.
export default function FreelancersDiff({ show, run, onSynced }) {
  const [confirming, setConfirming] = useState(false);
  const { added, removed } = show.freelancersDiff;
  if (added.length + removed.length === 0) return null;
  const edited = Boolean(show.freelancersEditedAt);

  async function sync() {
    let counts;
    const ok = await run(async () => {
      counts = await api(`/api/shows/${show.id}/freelancers/sync`, { method: 'POST' });
    });
    setConfirming(false);
    if (ok) onSynced(`Freelancerne er opdateret til setuppet: ${counts.added} kom til, ${counts.removed} gik fra.`);
  }

  return (
    <div className="flex flex-col gap-3 normal-case">
      <h3 className="border-b border-ink pb-2 text-label text-muted uppercase">Afviger fra setuppet</h3>
      <ul className="flex flex-col gap-1">
        {added.map((m) => (
          <li key={`+${m.freelancerId}`}>
            <span aria-hidden="true">+ </span>
            <span className="sr-only">Kommer til: </span>
            {person(m)}
          </li>
        ))}
        {removed.map((m) => (
          <li key={`-${m.freelancerId}`} className="text-muted">
            <span aria-hidden="true">− </span>
            <span className="sr-only">Går fra: </span>
            {person(m)}
          </li>
        ))}
      </ul>
      {edited && (
        <p className="text-muted">
          Ændret manuelt {dueText(show.freelancersEditedAt)} af {show.freelancersEditedBy?.name ?? 'en slettet bruger'}, så
          opdateringen af artisten springer showet over.
        </p>
      )}
      {confirming ? (
        <p className="flex flex-wrap items-center gap-3">
          Erstat de manuelle ændringer med setuppets freelancere?
          <button type="button" className={actionLink} onClick={sync}>
            Erstat
          </button>
          <button type="button" className={actionLink} onClick={() => setConfirming(false)}>
            Annullér
          </button>
        </p>
      ) : (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => (edited ? setConfirming(true) : sync())}>
          {edited ? 'Overrule: opdatér til setuppet' : 'Opdatér til setuppets freelancere'} <span aria-hidden="true">→</span>
        </Button>
      )}
    </div>
  );
}
