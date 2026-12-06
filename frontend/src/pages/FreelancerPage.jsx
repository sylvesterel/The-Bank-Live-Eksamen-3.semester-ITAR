import { Link, useParams } from 'react-router';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import ShowTable from '../components/ShowTable.jsx';
import AnswerState from '../components/AnswerState.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import { dateText, dueText, place } from '../format.js';
import useList from '../useList.js';

// Hvem der kan hvornår (003 FR-014): seneste svar per show, også for shows, freelanceren er fjernet fra.
function Answers({ shows }) {
  const answered = shows.filter((s) => s.answer);
  if (answered.length === 0) return null;
  return (
    <Section title="Svar">
      <Table label="Freelancerens svar" headers={['Dato', 'Show', 'Svar', 'Begrundelse', 'Svaret']}>
        {answered.map((s) => (
          <tr key={s.id} className="normal-case">
            <td>{dateText(s.startDate, s.endDate)}</td>
            <td>
              <Link to={`/shows/${s.id}`} className="hover:bg-mint">
                {s.artistName} · {place(s)}
              </Link>
            </td>
            <td>
              <AnswerState state={s.answer.answer} quiet />
            </td>
            <td className="whitespace-normal">{s.answer.reason}</td>
            <td className="text-muted">{dueText(s.answer.answeredAt)}</td>
          </tr>
        ))}
      </Table>
    </Section>
  );
}

export default function FreelancerPage() {
  const { id } = useParams();
  // ponytail: henter hele listen for at finde én freelancer (ca. 500); GET /freelancers/{id}, hvis listen vokser.
  const { list: freelancers, error } = useList('/api/freelancers');
  const { list: shows, error: showsError } = useList(`/api/freelancers/${id}/shows`);
  const freelancer = freelancers?.find((f) => String(f.id) === id);

  return (
    <>
      <PageHead
        crumbs={[['/freelancere', 'Freelancere']]}
        title={freelancer?.name ?? 'Freelancer'}
        action={
          freelancer && (
            <Button as={Link} to={`/freelancere/${id}/rediger`} variant="ghost">
              Rediger <span aria-hidden="true">→</span>
            </Button>
          )
        }
        meta={
          freelancer && (
            <>
              <a href={`mailto:${freelancer.email}`} className={textLink}>
                {freelancer.email}
              </a>
              <span className="text-muted">·</span>
              <span>{freelancer.phone}</span>
              <Status active={freelancer.isActive} />
              {freelancer.setups.map((s) => (
                <span key={s.setupId}>
                  <span className="text-muted">· </span>
                  <Link to={`/artister/${s.artistId}`} className={textLink}>
                    {s.systemoneName}
                  </Link>
                  <span className="text-muted"> ({s.relation})</span>
                </span>
              ))}
            </>
          )
        }
      />
      <NavigationNotice />
      <ErrorText>{error || showsError}</ErrorText>
      {freelancers && !freelancer && <EmptyState>Freelanceren findes ikke.</EmptyState>}

      {shows === null && !showsError && <p className="text-muted normal-case">Henter shows …</p>}
      {shows?.length === 0 && <EmptyState>Freelanceren er ikke knyttet til nogen shows.</EmptyState>}
      {shows?.length > 0 && <Answers shows={shows} />}
      {shows?.length > 0 && <ShowTable label="Freelancerens shows" shows={shows} />}
    </>
  );
}
