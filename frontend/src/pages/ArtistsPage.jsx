import { Link } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table, { LinkRow } from '../components/Table.jsx';
import useList from '../useList.js';

export default function ArtistsPage() {
  const { list, error, run } = useList('/api/artists');

  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api('/api/setups', { method: 'POST', body }))) form.reset();
  }

  return (
    <>
      <PageHead
        title="Artister"
        action={
          <Button as={Link} to="/artister/import">
            Importér artister <span aria-hidden="true">→</span>
          </Button>
        }
      />
      <ErrorText>{error}</ErrorText>

      {list === null && !error && <p className="text-muted normal-case">Henter artister …</p>}
      {list?.length === 0 && (
        <EmptyState>Der er ingen artister endnu. Importér et artistudtræk, eller opret et setup herunder.</EmptyState>
      )}
      {list?.length > 0 && (
        <Table label="Artister" headers={['Artist', 'Setups']} framed>
          {list.map((artist) => (
            <LinkRow key={artist.id} to={`/artister/${artist.id}`}>
              <td className="font-medium whitespace-nowrap normal-case">
                <Link to={`/artister/${artist.id}`}>{artist.name}</Link>
              </td>
              <td>
                <ul className="flex flex-col gap-1">
                  {artist.setups.map((setup) => (
                    <li key={setup.id}>
                      <span className="normal-case">{setup.systemoneName}</span>
                      <span className="text-muted normal-case"> · {setup.memberCount} personer</span>
                    </li>
                  ))}
                </ul>
              </td>
            </LinkRow>
          ))}
        </Table>
      )}

      <Section title="Nyt setup">
        <form onSubmit={create} className="grid items-end gap-5 md:grid-cols-[1fr_auto]">
          <Field
            label="Navn fra SystemOne"
            name="systemoneName"
            placeholder="Ella August - Band"
            autoComplete="off"
            required
            minLength={5}
            maxLength={300}
          />
          <Button type="submit" variant="ghost">
            Opret <span aria-hidden="true">+</span>
          </Button>
        </form>
      </Section>
    </>
  );
}
