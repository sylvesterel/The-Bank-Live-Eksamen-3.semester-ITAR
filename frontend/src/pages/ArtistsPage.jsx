import { Link, useSearchParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import Field from '../components/Field.jsx';
import PageHead from '../components/PageHead.jsx';
import SearchField from '../components/SearchField.jsx';
import Section from '../components/Section.jsx';
import Table, { LinkRow } from '../components/Table.jsx';
import useList from '../useList.js';

export default function ArtistsPage() {
  const { list: artists, error, run } = useList('/api/artists');
  // Søgningen sker i browseren: listen er afgrænset (højst et par hundrede) og allerede hentet, så hvert tastetryk
  // ikke behøver en forespørgsel. Den står i URL'en som de andre listers, så den overlever et klik ind og tilbage.
  const [params, setParams] = useSearchParams();
  const q = params.get('soeg') ?? '';
  const list = artists?.filter((a) => a.name.toLocaleLowerCase('da').includes(q.toLocaleLowerCase('da')));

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

      {artists?.length > 0 && (
        <SearchField
          label="Søg"
          placeholder="Artistens navn"
          value={q}
          onChange={(value) => setParams(value ? { soeg: value } : {}, { replace: true })}
          className="max-w-md"
        />
      )}
      {!artists && !error && <p className="text-muted normal-case">Henter artister …</p>}
      {artists?.length === 0 && (
        <EmptyState>Der er ingen artister endnu. Importér et artistudtræk, eller opret et setup herunder.</EmptyState>
      )}
      {artists?.length > 0 && list.length === 0 && <EmptyState>Ingen artister matcher "{q}".</EmptyState>}
      {list?.length > 0 && (
        <Table label="Artister" headers={['Artist', 'Setups']} framed>
          {list.map((artist) => (
            <LinkRow key={artist.id} to={`/artister/${artist.id}`}>
              <td className="font-medium whitespace-nowrap normal-case">
                <Link to={`/artister/${artist.id}`}>{artist.name}</Link>
              </td>
              <td>
                {/* Artistens navn står allerede i rækken, så setuppet nævnes ved sit eget navn; det fulde SystemOne-navn
                    ligger i title. På én linje, så hver artist er én række. */}
                <ul className="flex flex-wrap gap-x-6 gap-y-1 normal-case">
                  {artist.setups.map((setup) => (
                    <li key={setup.id} title={setup.systemoneName}>
                      {setup.name}
                      <span className="text-muted"> · {setup.memberCount} {setup.memberCount === 1 ? 'person' : 'personer'}</span>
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
