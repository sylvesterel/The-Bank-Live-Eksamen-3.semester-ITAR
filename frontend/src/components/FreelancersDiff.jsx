import { useState } from 'react';
import { api } from '../api.js';
import { dueText, who } from '../format.js';
import Button from './Button.jsx';
import Confirm from './Confirm.jsx';

const person = (m) => `${m.name} · ${m.relation}`;

// Hvordan showet afviger fra setuppet, og opdateringen til setuppet (FR-048, 003 FR-030). Forskellen vises roligt, da
// den ikke kræver handling. Opdateringen bekræftes, når den fjerner nogen eller erstatter manuelle ændringer, fordi en
// fjernet freelancer kan have sagt ja, og et manuelt ændret show afviger med vilje (artistens masseopdatering springer
// det over).
export default function FreelancersDiff({ show, run, onSynced }) {
  const [confirming, setConfirming] = useState(false);
  const { added, removed } = show.freelancersDiff;
  if (added.length + removed.length === 0) return null;
  const edited = Boolean(show.freelancersEditedAt);

  async function sync() {
    setConfirming(false);
    let counts;
    const ok = await run(async () => {
      counts = await api(`/api/shows/${show.id}/freelancers/sync`, { method: 'POST' });
    });
    if (ok) onSynced(`Showet har nu setuppets freelancere: ${counts.added} kom til, ${counts.removed} gik fra.`);
  }

  const consequence = [
    edited && `De manuelle ændringer fra ${dueText(show.freelancersEditedAt)} går tabt.`,
    removed.length > 0 && `${removed.map((m) => m.name).join(', ')} tages af showet.`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3 border border-dashed border-ink p-4 normal-case">
      <h3 className="text-label text-muted uppercase">Afviger fra setuppet</h3>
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
          Ændret manuelt {dueText(show.freelancersEditedAt)} af {who(show.freelancersEditedBy)}, så opdateringen af hele
          artisten springer showet over.
        </p>
      )}
      {confirming ? (
        <Confirm verb="Opdatér" onConfirm={sync} onCancel={() => setConfirming(false)}>
          Giv showet setuppets freelancere? {consequence.join(' ')}
        </Confirm>
      ) : (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => (consequence.length ? setConfirming(true) : sync())}>
          Opdatér til setuppet <span aria-hidden="true">→</span>
        </Button>
      )}
    </div>
  );
}
