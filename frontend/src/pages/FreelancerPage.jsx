import { Link, useLocation, useParams } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import ShowTable from '../components/ShowTable.jsx';
import { Status } from '../components/Table.jsx';
import useList from '../useList.js';

export default function FreelancerPage() {
  const { id } = useParams();
  const notice = useLocation().state?.notice;
  // ponytail: henter hele listen for at finde én freelancer (ca. 500); GET /freelancers/{id}, hvis listen vokser.
  const { list: freelancers, error } = useList('/api/freelancers');
  const { list: shows, error: showsError } = useList(`/api/freelancers/${id}/shows`);
  const freelancer = freelancers?.find((f) => String(f.id) === id);

  return (
    <>
      <div className="flex flex-col gap-3">
        <Link to="/freelancere" className="self-start text-label text-muted hover:text-ink">
          <span aria-hidden="true">← </span>Freelancere
        </Link>
        <PageHead
          title={freelancer?.name ?? 'Freelancer'}
          action={
            freelancer && (
              <Button as={Link} to={`/freelancere/${id}/rediger`} variant="ghost">
                Rediger <span aria-hidden="true">→</span>
              </Button>
            )
          }
        />
        {freelancer && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] normal-case">
            <a href={`mailto:${freelancer.email}`} className="underline underline-offset-4 hover:bg-mint">
              {freelancer.email}
            </a>
            <span className="text-muted">·</span>
            <span>{freelancer.phone}</span>
            <Status active={freelancer.isActive} />
            {freelancer.setups.map((s) => (
              <span key={s.setupId}>
                <span className="text-muted">· </span>
                <Link to={`/artister/${s.artistId}`} className="underline underline-offset-4 hover:bg-mint">
                  {s.systemoneName}
                </Link>
                <span className="text-muted"> ({s.relation})</span>
              </span>
            ))}
          </div>
        )}
      </div>
      {notice && (
        <p role="status" className="self-start bg-mint px-2 py-1 normal-case">
          {notice}
        </p>
      )}
      <ErrorText>{error || showsError}</ErrorText>
      {freelancers && !freelancer && <EmptyState>Freelanceren findes ikke.</EmptyState>}

      {shows === null && !showsError && <p className="text-muted normal-case">Henter shows …</p>}
      {shows?.length === 0 && <EmptyState>Freelanceren er ikke knyttet til nogen shows.</EmptyState>}
      {shows?.length > 0 && <ShowTable label="Freelancerens shows" shows={shows} />}
    </>
  );
}
