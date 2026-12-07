import { useEffect, useState } from 'react';
import { api } from '../api.js';
import useList from '../useList.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';

const option = (f) => `${f.name} · ${f.email}`;

export default function AddShowFreelancer({ show, run, onAdded }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="self-start" onClick={() => setOpen(true)}>
        Tilføj freelancer <span aria-hidden="true">+</span>
      </Button>
    );
  }
  return <AddForm show={show} run={run} onAdded={onAdded} onClose={() => setOpen(false)} />;
}

// "Skift" (003 FR-025): samme formular, men den nye freelancer erstatter replacing i ét trin, med dennes relation.
export function ReplaceFreelancer({ show, member, run, onDone, onClose }) {
  return <AddForm show={show} run={run} onAdded={onDone} onClose={onClose} replacing={member} />;
}

// Formularen som en række under den freelancer, der skiftes, så tabellen ikke folder sig ud (002 FR-041)
export function SwapRow({ colSpan, ...props }) {
  return (
    <tr>
      <td colSpan={colSpan} className="whitespace-normal">
        <ReplaceFreelancer {...props} />
      </td>
    </tr>
  );
}

// Søgbar liste (datalist) frem for en dropdown, fordi der er mange freelancere. Serveren søger, mens man skriver, og
// giver højst 20 aktive forslag (004 FR-011); dem, der allerede er på showet, sorteres fra her.
function AddForm({ show, run, onAdded, onClose, replacing = null }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  // Den valgte huskes, fordi forslagene skifter med teksten: valget er et præcist id, ikke det, der står i feltet.
  const [chosen, setChosen] = useState(null);
  const [error, setError] = useState('');
  const { list: found, error: searchError } = useList(`/api/freelancers?${new URLSearchParams({ status: 'active', limit: 20, ...(q && { q }) })}`);
  const onShow = new Set(show.members.map((m) => m.freelancerId));
  const choices = found?.items.filter((f) => !onShow.has(f.id)) ?? [];

  // Først en forespørgsel, når man holder en pause i skrivningen; et valgt forslag er ikke en ny søgning. Retter man i
  // et valgt forslag, søges på navnet foran " · ", så forslagene ikke forsvinder.
  useEffect(() => {
    if (chosen) return undefined;
    const timer = setTimeout(() => setQ(text.split(' · ')[0].trim().slice(0, 100)), 250);
    return () => clearTimeout(timer);
  }, [text, chosen]);

  function type(event) {
    setText(event.target.value);
    setChosen(choices.find((f) => option(f) === event.target.value) ?? null);
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!chosen) {
      setError('Vælg en freelancer fra listen.');
      return;
    }
    setError('');
    const relation = form.get('relation').trim();
    const body = { freelancerId: chosen.id, relation };
    const ok = await run(() =>
      replacing
        ? api(`/api/shows/${show.id}/freelancers/${replacing.freelancerId}`, { method: 'PUT', body })
        : api(`/api/shows/${show.id}/freelancers`, { method: 'POST', body }),
    );
    if (!ok) return;
    onClose();
    onAdded(replacing ? `${replacing.name} er skiftet ud med ${chosen.name} som ${relation}. ${chosen.name} står som "Kan".` : `${chosen.name} er tilføjet showet som ${relation}.`);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-5 normal-case">
      <Field
        label={replacing ? `Skift ${replacing.name} ud med` : 'Freelancer'}
        name="freelancer"
        value={text}
        onChange={type}
        autoComplete="off"
        list={`freelancers-${show.id}`}
        required
        autoFocus
        className="min-w-72"
      />
      <datalist id={`freelancers-${show.id}`}>
        {choices.map((f) => (
          <option key={f.id} value={option(f)} />
        ))}
      </datalist>
      <Field
        label="Rolle"
        name="relation"
        required
        maxLength={100}
        pattern=".*\S.*"
        placeholder="Fx Trommeslager"
        defaultValue={replacing?.relation}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          {replacing ? 'Skift' : 'Tilføj'} <span aria-hidden="true">{replacing ? '⇄' : '+'}</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Annullér
        </Button>
      </div>
      <div className="w-full">
        {/* Uden forslag kan der ikke vælges, så en fejlet søgning skal siges, ellers ligner den "ingen fundet" */}
        <ErrorText>{error || searchError}</ErrorText>
      </div>
    </form>
  );
}
