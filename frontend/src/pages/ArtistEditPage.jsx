import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmployeeSelect from '../components/EmployeeSelect.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import useList from '../useList.js';

export default function ArtistEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { list: artist, error: loadError } = useList(`/api/artists/${id}`);
  // undefined = ikke ændret, så Gem uden valg ikke fjerner en deaktiveret agent, som listen ikke kan vise.
  const [agentId, setAgentId] = useState();
  const [error, setError] = useState('');
  const back = `/artister/${id}`;
  const name = artist?.name ?? 'artist';

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      if (agentId !== undefined) await api(`/api/artists/${id}/agent`, { method: 'PUT', body: { userId: agentId } });
      navigate(back, { state: { notice: 'Agenten er gemt.' } });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <nav aria-label="Brødkrumme" className="text-label text-muted">
          <span aria-hidden="true">← </span>
          <Link to="/artister" className="hover:text-ink">
            Artister
          </Link>
          {' / '}
          <Link to={back} className="hover:text-ink">
            {artist?.name ?? 'Artist'}
          </Link>
        </nav>
        <PageHead
          title={`Rediger ${name}`}
          compact
          action={
            <>
              <Button as={Link} to={back} variant="ghost">
                Annullér
              </Button>
              <Button type="submit" form="artist-edit" disabled={!artist}>
                Gem <span aria-hidden="true">→</span>
              </Button>
            </>
          }
        />
      </div>
      <ErrorText>{error || loadError}</ErrorText>
      {!artist && !loadError && <p className="text-muted normal-case">Henter artist …</p>}

      {artist && (
        <form id="artist-edit" onSubmit={save} className="flex max-w-xl flex-col gap-5">
          <EmployeeSelect label="Ansvarlig agent" empty="Ingen agent" value={artist.agent?.id} onChange={setAgentId} />
          {artist.agent && !artist.agent.active && (
            <p className="max-w-prose leading-relaxed text-muted normal-case">
              {artist.agent.name} er deaktiveret og kan ikke vælges igen. Vælg en ny agent.
            </p>
          )}
        </form>
      )}
    </>
  );
}
