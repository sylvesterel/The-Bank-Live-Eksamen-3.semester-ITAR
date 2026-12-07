import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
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
  // undefined = ikke ændret, så Gem uden valg ikke fjerner en deaktiveret agent eller produktionsansvarlig, som listen
  // ikke kan vise.
  const [agentId, setAgentId] = useState();
  const [productionId, setProductionId] = useState();
  const [error, setError] = useState('');
  const name = artist?.name ?? 'artist';
  // Kom man fra en opgave eller runden for at vælge en person, er det dertil, man skal tilbage, ikke artistsiden.
  const from = useLocation().state?.from;
  const back = from?.[0] ?? `/artister/${id}`;

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      if (agentId !== undefined) await api(`/api/artists/${id}/agent`, { method: 'PUT', body: { userId: agentId } });
      if (productionId !== undefined) await api(`/api/artists/${id}/production`, { method: 'PUT', body: { userId: productionId } });
      navigate(back, { state: { notice: 'Artisten er gemt.' } });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageHead
        crumbs={
          from ? [from] : [
            ['/artister', 'Artister'],
            [back, artist?.name ?? 'Artist'],
          ]
        }
        title={`Rediger ${name}`}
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
          <EmployeeSelect
            label="Produktionsansvarlig"
            empty="Ingen produktionsansvarlig"
            value={artist.production?.id}
            onChange={setProductionId}
          />
          {artist.production && !artist.production.active && (
            <p className="max-w-prose leading-relaxed text-muted normal-case">
              {artist.production.name} er deaktiveret og kan ikke vælges igen. Vælg en ny produktionsansvarlig.
            </p>
          )}
        </form>
      )}
    </>
  );
}
