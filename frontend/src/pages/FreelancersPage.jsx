import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import useList from '../useList.js';

const deleteWarning = 'Alle oplysninger om personen slettes og kan ikke gendannes';

export default function FreelancersPage() {
  const me = useOutletContext();
  const { list, error, run } = useList('/api/freelancers');
  const [editing, setEditing] = useState(null);

  const request = (method, id, body) => run(() => api(`/api/freelancers/${id}`, { method, body }));

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    const ok = editing
      ? await request('PATCH', editing.id, body)
      : await run(() => api('/api/freelancers', { method: 'POST', body }));
    if (!ok) return;
    setEditing(null);
    form.reset();
  }

  function remove(f) {
    if (window.confirm(`Slet ${f.name} permanent?\n\n${deleteWarning}.`)) request('DELETE', f.id);
  }

  return (
    <>
      <PageHead title="Freelancere" num="/02" />
      <ErrorText>{error}</ErrorText>

      <Section title={editing ? `Ret ${editing.name}` : 'Ny freelancer'}>
        {/* key nulstiller felterne, når der skiftes mellem ny og ret. */}
        <form key={editing?.id ?? 'new'} onSubmit={save} className="grid items-end gap-5 md:grid-cols-[1fr_1fr_1fr_auto]">
          <Field label="Navn" name="name" defaultValue={editing?.name} autoFocus={Boolean(editing)} autoComplete="off" required maxLength={200} />
          <Field label="Mail" name="email" type="email" defaultValue={editing?.email} autoComplete="off" required maxLength={254} />
          <Field label="Telefon" name="phone" type="tel" defaultValue={editing?.phone} autoComplete="off" required maxLength={30} />
          <div className="flex gap-2">
            <Button type="submit">
              {editing ? 'Gem' : 'Registrér'} <span aria-hidden="true">{editing ? '→' : '+'}</span>
            </Button>
            {editing && (
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Annullér
              </Button>
            )}
          </div>
        </form>
      </Section>

      <Section title="Alle freelancere">
        {list?.length === 0 && <EmptyState>Der er ingen freelancere endnu.</EmptyState>}
        {list?.length > 0 && (
          <Table label="Freelancere" headers={['Navn', 'Mail', 'Telefon', 'Status', 'Handling']}>
            {list.map((f) => (
              <tr key={f.id}>
                <td className="font-display text-lg font-semibold normal-case">{f.name}</td>
                <td className="normal-case">{f.email}</td>
                <td className="whitespace-nowrap">{f.phone}</td>
                <td>
                  <Status active={f.isActive} />
                </td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(f)}>
                      Ret
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => request('PATCH', f.id, { isActive: !f.isActive })}>
                      {f.isActive ? 'Deaktivér' : 'Genaktivér'}
                    </Button>
                    {/* Kun UX: backend afviser sletning fra alle andre end administratorer. */}
                    {me.role === 'admin' && (
                      <Button variant="ghost" size="sm" onClick={() => remove(f)}>
                        Slet permanent
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </>
  );
}
