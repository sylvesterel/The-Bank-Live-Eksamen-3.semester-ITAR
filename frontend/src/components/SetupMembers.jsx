import { Link } from 'react-router';
import { api } from '../api.js';
import Button, { quietLink } from './Button.jsx';
import Field from './Field.jsx';
import Section from './Section.jsx';
import Table, { Status } from './Table.jsx';

// Et setups freelancere. Står både på artistsiden og på bemandingssiden, hvor den produktionsansvarlige retter setuppet
// midt i en godkendelse (003 FR-006). run er sidens useList-run, så listen hentes igen efter hver ændring.
export default function SetupMembers({ setup, run }) {
  const member = (freelancerId, method, body) =>
    run(() => api(`/api/setups/${setup.id}/members/${freelancerId}`, { method, body }));

  async function add(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api(`/api/setups/${setup.id}/members`, { method: 'POST', body }))) form.reset();
  }

  function saveRelation(event, m) {
    const relation = event.target.value.trim();
    // En tom relation er ugyldig, så feltet går tilbage til den gemte værdi i stedet for at blive stående tomt.
    if (!relation) event.target.value = m.relation;
    else if (relation !== m.relation) member(m.freelancerId, 'PATCH', { relation });
  }

  return (
    <Section title={setup.systemoneName}>
      {setup.members.length === 0 && <p className="text-muted normal-case">Der er ingen personer i setuppet endnu.</p>}
      {setup.members.length > 0 && (
        <Table label={`Personer i ${setup.systemoneName}`} headers={['Navn', 'Mail', 'Telefon', 'Relation', 'Status', '']}>
          {setup.members.map((m) => (
            <tr key={m.freelancerId} className="normal-case">
              <td className="font-medium whitespace-nowrap">
                <Link to={`/freelancere/${m.freelancerId}`} className="hover:bg-mint">
                  {m.name}
                </Link>
              </td>
              <td>{m.email}</td>
              <td className="whitespace-nowrap">{m.phone}</td>
              <td>
                {/* key genskaber feltet med serverens værdi efter hver gemning. */}
                <input
                  key={m.relation}
                  aria-label={`Relation for ${m.name}`}
                  defaultValue={m.relation}
                  required
                  maxLength={100}
                  onBlur={(event) => saveRelation(event, m)}
                  onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                  className="w-full min-w-32 border-0 border-b border-soft bg-transparent py-1 focus:border-ink"
                />
              </td>
              <td>
                <Status active={m.isActive} />
              </td>
              <td className="text-right whitespace-nowrap">
                <button type="button" className={quietLink} onClick={() => member(m.freelancerId, 'DELETE')}>
                  Fjern<span className="sr-only"> {m.name} fra setuppet</span>
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <details className="group">
        <summary className="inline-flex cursor-pointer items-center gap-4 border border-current px-3 py-1.5 uppercase hover:border-mint hover:bg-mint group-open:mb-5 [&::-webkit-details-marker]:hidden">
          Tilføj person <span aria-hidden="true">+</span>
        </summary>
        <form onSubmit={add} className="grid items-end gap-5 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <Field label="Navn" name="name" autoComplete="off" required maxLength={200} />
          <Field label="Mail" name="email" type="email" autoComplete="off" required maxLength={254} />
          <Field label="Telefon" name="phone" type="tel" autoComplete="off" required maxLength={30} />
          <Field label="Relation" name="relation" placeholder="Trommeslager" autoComplete="off" required maxLength={100} />
          <Button type="submit" variant="ghost">
            Tilføj <span aria-hidden="true">+</span>
          </Button>
        </form>
      </details>
    </Section>
  );
}
