import { useState } from 'react';
import { api } from '../api.js';
import useList from '../useList.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';

const option = (f) => `${f.name} · ${f.email}`;

// Søgbar liste (datalist) frem for en dropdown, fordi der er ca. 500 freelancere. Kun aktive, som ikke allerede er på showet.
export default function AddShowFreelancer({ show, run, onAdded }) {
  const { list: freelancers } = useList('/api/freelancers');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const onShow = new Set(show.members.map((m) => m.freelancerId));
  const choices = freelancers?.filter((f) => f.isActive && !onShow.has(f.id)) ?? [];

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chosen = choices.find((f) => option(f) === form.get('freelancer'));
    if (!chosen) {
      setError('Vælg en freelancer fra listen.');
      return;
    }
    setError('');
    const relation = form.get('relation').trim();
    const ok = await run(() => api(`/api/shows/${show.id}/freelancers`, { method: 'POST', body: { freelancerId: chosen.id, relation } }));
    if (!ok) return;
    setOpen(false);
    onAdded(`${chosen.name} er tilføjet showet som ${relation}.`);
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="self-start" onClick={() => setOpen(true)}>
        Tilføj freelancer <span aria-hidden="true">→</span>
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-5 normal-case">
      <Field label="Freelancer" name="freelancer" list={`freelancers-${show.id}`} required autoFocus className="min-w-72" />
      <datalist id={`freelancers-${show.id}`}>
        {choices.map((f) => (
          <option key={f.id} value={option(f)} />
        ))}
      </datalist>
      <Field label="Relation" name="relation" required maxLength={100} pattern=".*\S.*" placeholder="Fx Afløser" />
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Tilføj <span aria-hidden="true">→</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Annullér
        </Button>
      </div>
      <div className="w-full">
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
