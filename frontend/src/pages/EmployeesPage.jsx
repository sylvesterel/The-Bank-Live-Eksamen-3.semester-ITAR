import { api } from '../api.js';
import Button, { quietLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import useList from '../useList.js';

const roleKeys = ['admin', 'employee'];

function RoleOptions({ names }) {
  return roleKeys.map((key) => (
    <option key={key} value={key}>
      {names[key] ?? key}
    </option>
  ));
}

export default function EmployeesPage() {
  const { list, error, run } = useList('/api/employees');
  // Visningsnavne findes kun i API'et (role.name); en rolle uden medarbejdere vises med sin nøgle.
  const roleNames = Object.fromEntries((list ?? []).map((e) => [e.role, e.roleName]));

  const update = (id, body) => run(() => api(`/api/employees/${id}`, { method: 'PATCH', body }));

  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api('/api/employees', { method: 'POST', body }))) form.reset();
  }

  return (
    <>
      <PageHead title="Medarbejdere" />
      <ErrorText>{error}</ErrorText>

      {list === null && !error && <p className="text-muted normal-case">Henter medarbejdere …</p>}
      {list?.length === 0 && <EmptyState>Der er ingen medarbejdere endnu.</EmptyState>}
      {list?.length > 0 && (
        <Table label="Medarbejdere" headers={['Navn', 'Mail', 'Rolle', 'Status', '']} framed>
          {list.map((e) => (
            <tr key={e.id}>
              <td className="font-medium normal-case">{e.name}</td>
              <td className="normal-case">{e.email}</td>
              <td>
                <select
                  aria-label={`Rolle for ${e.name}`}
                  value={e.role}
                  onChange={(event) => update(e.id, { role: event.target.value })}
                  className="border-0 border-b border-ink bg-transparent py-1"
                >
                  <RoleOptions names={roleNames} />
                </select>
              </td>
              <td>
                <Status active={e.isActive} />
              </td>
              <td className="text-right">
                <button type="button" className={quietLink} onClick={() => update(e.id, { isActive: !e.isActive })}>
                  {e.isActive ? 'Deaktivér' : 'Genaktivér'}
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Section title="Ny medarbejder">
        <form onSubmit={create} className="grid items-end gap-5 md:grid-cols-[1fr_1fr_200px_auto]">
          <Field label="Navn" name="name" autoComplete="off" required maxLength={200} />
          <Field label="Mail" name="email" type="email" autoComplete="off" required maxLength={254} />
          <Field label="Rolle" name="role" as="select" defaultValue="employee">
            <RoleOptions names={roleNames} />
          </Field>
          <Button type="submit" variant="ghost">
            Registrér <span aria-hidden="true">+</span>
          </Button>
        </form>
      </Section>
    </>
  );
}
