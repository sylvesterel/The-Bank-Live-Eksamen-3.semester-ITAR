import { Link, useParams } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import ShowTable from '../components/ShowTable.jsx';
import { Status } from '../components/Table.jsx';
import useList from '../useList.js';

export default function FreelancerPage() {
  const { id } = useParams();
  // ponytail: henter hele listen for at finde én freelancer (ca. 500); GET /freelancers/{id}, hvis listen vokser.
  const { list: freelancers, error } = useList('/api/freelancers');
  const { list: shows, error: showsError } = useList(`/api/freelancers/${id}/shows`);
  const freelancer = freelancers?.find((f) => String(f.id) === id);

  return (
    <>
      <Link to="/freelancere" className="self-start text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Freelancere
      </Link>
      <PageHead title={freelancer?.name ?? 'Freelancer'} num="/03" />
      <ErrorText>{error || showsError}</ErrorText>
      {freelancers && !freelancer && <EmptyState>Freelanceren findes ikke.</EmptyState>}

      {freelancer && (
        <Section title="Kontakt og setups">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <dt className="text-[11px] text-muted">Mail</dt>
              <dd className="normal-case">
                <a href={`mailto:${freelancer.email}`} className="underline underline-offset-4 hover:bg-mint">
                  {freelancer.email}
                </a>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-[11px] text-muted">Telefon</dt>
              <dd>{freelancer.phone}</dd>
            </div>
            <div className="flex flex-col items-start gap-1">
              <dt className="text-[11px] text-muted">Status</dt>
              <dd>
                <Status active={freelancer.isActive} />
              </dd>
            </div>
          </dl>
          {freelancer.setups.length === 0 && <EmptyState>Freelanceren er ikke i nogen setups.</EmptyState>}
          <ul className="flex flex-col gap-1 normal-case">
            {freelancer.setups.map((s) => (
              <li key={s.setupId}>
                <Link to={`/artister/${s.artistId}`} className="underline underline-offset-4 hover:bg-mint">
                  {s.systemoneName}
                </Link>
                <span className="text-muted"> · {s.relation}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Shows">
        {shows === null && !showsError && <p className="text-muted">Henter shows …</p>}
        {shows?.length === 0 && <EmptyState>Freelanceren er ikke knyttet til nogen shows.</EmptyState>}
        {shows?.length > 0 && <ShowTable label="Freelancerens shows" shows={shows} />}
      </Section>
    </>
  );
}
