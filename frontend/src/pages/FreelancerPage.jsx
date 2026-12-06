import { Link, useParams } from 'react-router';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import ShowTable from '../components/ShowTable.jsx';
import { MemberAnswer } from '../components/AnswerState.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import { dateText, dueText, place } from '../format.js';
import useList from '../useList.js';

// Et show, freelanceren er taget af, kræver ingen afløser længere; det sidste svar står som dæmpet historik (FR-014).
function FormerAnswer({ answer }) {
  return (
    <span className="whitespace-normal text-muted">
      Fjernet fra showet · {answer.answer === 'declined' ? 'kunne ikke' : 'kunne'} ({dueText(answer.answeredAt)})
      {answer.reason && `: "${answer.reason}"`}
    </span>
  );
}

// Hvem der kan hvornår (003 FR-014): svaret, der gælder, for hvert kommende show i produktionen, udledt som på
// bemandingen, og det sidste svar på shows, freelanceren er fjernet fra. Afholdte shows står kun i listen nedenfor.
function Answers({ shows }) {
  // sv-SE giver dagens dato som "YYYY-MM-DD" i browserens tidszone, samme form som showets datoer
  const today = new Date().toLocaleDateString('sv-SE');
  const asked = shows.filter((s) => (s.productionAt || s.answer) && (s.endDate ?? s.startDate) >= today);
  if (asked.length === 0) return null;
  return (
    <Section title="Svar på kommende shows">
      <Table label="Freelancerens svar" headers={['Dato', 'Show', 'Svar']}>
        {asked.map((s) => (
          <tr key={s.id} className="normal-case">
            <td className="align-top">{dateText(s.startDate, s.endDate)}</td>
            <td className="align-top">
              <Link to={`/shows/${s.id}`} className="hover:bg-mint">
                {s.artistName} · {place(s)}
              </Link>
            </td>
            <td>{s.member ? <MemberAnswer member={s.member} /> : <FormerAnswer answer={s.answer} />}</td>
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
      {shows?.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-semibold tracking-display normal-case">Alle shows</h2>
          <ShowTable label="Freelancerens shows" shows={shows} />
        </section>
      )}
    </>
  );
}
