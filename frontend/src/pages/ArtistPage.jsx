import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmployeeSelect from '../components/EmployeeSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import useList from '../useList.js';

export default function ArtistPage() {
  const { id } = useParams();
  const { list: artist, error, run } = useList(`/api/artists/${id}`);

  const member = (setupId, freelancerId, method, body) =>
    run(() => api(`/api/setups/${setupId}/members/${freelancerId}`, { method, body }));

  async function add(event, setupId) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api(`/api/setups/${setupId}/members`, { method: 'POST', body }))) form.reset();
  }

  function saveRelation(event, setupId, m) {
    const relation = event.target.value.trim();
    // En tom relation er ugyldig, så feltet går tilbage til den gemte værdi i stedet for at blive stående tomt.
    if (!relation) event.target.value = m.relation;
    else if (relation !== m.relation) member(setupId, m.freelancerId, 'PATCH', { relation });
  }

  return (
    <>
      <Link to="/artister" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Artister
      </Link>
      <PageHead title={artist?.name ?? 'Artist'} num="/02" />
      <ErrorText>{error}</ErrorText>

      {artist && (
        <Section title="Agent">
          <EmployeeSelect
            label="Ansvarlig agent"
            empty="Ingen agent"
            value={artist.agent?.id}
            onChange={(userId) => run(() => api(`/api/artists/${id}/agent`, { method: 'PUT', body: { userId } }))}
          />
        </Section>
      )}

      {artist?.setups.map((setup) => (
        <Section key={setup.id} title={setup.systemoneName}>
          {setup.members.length === 0 && <EmptyState>Der er ingen personer i setuppet endnu.</EmptyState>}
          {setup.members.length > 0 && (
            <Table label={`Personer i ${setup.systemoneName}`} headers={['Navn', 'Mail', 'Telefon', 'Relation', 'Status', 'Handling']}>
              {setup.members.map((m) => (
                <tr key={m.freelancerId}>
                  <td className="font-display text-lg font-semibold normal-case">{m.name}</td>
                  <td className="normal-case">{m.email}</td>
                  <td className="whitespace-nowrap">{m.phone}</td>
                  <td>
                    {/* key genskaber feltet med serverens værdi efter hver gemning. */}
                    <input
                      key={m.relation}
                      aria-label={`Relation for ${m.name}`}
                      defaultValue={m.relation}
                      required
                      maxLength={100}
                      onBlur={(event) => saveRelation(event, setup.id, m)}
                      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      className="w-full min-w-32 border-0 border-b border-ink bg-transparent py-1"
                    />
                  </td>
                  <td>
                    <Status active={m.isActive} />
                  </td>
                  <td>
                    <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => member(setup.id, m.freelancerId, 'DELETE')}>
                      Fjern fra setup
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )}

          <form onSubmit={(event) => add(event, setup.id)} className="grid items-end gap-5 border-t border-soft pt-5 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
            <Field label="Navn" name="name" autoComplete="off" required maxLength={200} />
            <Field label="Mail" name="email" type="email" autoComplete="off" required maxLength={254} />
            <Field label="Telefon" name="phone" type="tel" autoComplete="off" required maxLength={30} />
            <Field label="Relation" name="relation" placeholder="Trommeslager" autoComplete="off" required maxLength={100} />
            <Button type="submit">
              Tilføj person <span aria-hidden="true">+</span>
            </Button>
          </form>
        </Section>
      ))}
    </>
  );
}
