import { Link, useParams } from 'react-router';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import MissingShows from '../components/MissingShows.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import OutOfSync from '../components/OutOfSync.jsx';
import PageHead from '../components/PageHead.jsx';
import SetupMembers from '../components/SetupMembers.jsx';
import useList from '../useList.js';

export default function ArtistPage() {
  const { id } = useParams();
  const { list: artist, error, run } = useList(`/api/artists/${id}`);

  return (
    <>
      <PageHead
        crumbs={[['/artister', 'Artister']]}
        title={artist?.name ?? 'Artist'}
        action={
          artist && (
            <>
              <Button as={Link} to={`/bemanding/${id}`} state={{ from: [`/artister/${id}`, artist.name] }} variant="ghost">
                Bemanding <span aria-hidden="true">→</span>
              </Button>
              <Button as={Link} to={`/artister/${id}/rediger`} variant="ghost">
                Rediger <span aria-hidden="true">→</span>
              </Button>
            </>
          )
        }
        meta={
          artist && (
            <span>
              <span className="text-label text-muted uppercase">Agent </span>
              {artist.agent?.name ?? 'Ingen agent'}
              <span className="text-label text-muted uppercase"> · Produktionsansvarlig </span>
              {artist.production?.name ?? 'Ingen'}
              <span className="text-muted"> · {artist.setups.length} {artist.setups.length === 1 ? 'setup' : 'setups'}</span>
            </span>
          )
        }
      />
      <NavigationNotice />
      {artist && <OutOfSync artist={artist} run={run} />}
      <ErrorText>{error}</ErrorText>
      {!artist && !error && <p className="text-muted normal-case">Henter artist …</p>}

      {artist?.setups.map((setup) => (
        <SetupMembers key={setup.id} setup={setup} run={run} />
      ))}
      {artist && <MissingShows artist={artist} />}
    </>
  );
}
