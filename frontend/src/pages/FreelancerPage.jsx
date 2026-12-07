import { Link, useParams } from 'react-router';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import ShowTable from '../components/ShowTable.jsx';
import { MemberAnswer } from '../components/AnswerState.jsx';
import Section from '../components/Section.jsx';
import Table, { Status } from '../components/Table.jsx';
import Tabs from '../components/Tabs.jsx';
import { dateText, dueText, place } from '../format.js';
import { periods } from '../showFields.js';
import useList from '../useList.js';
import usePaged from '../usePaged.js';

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
// bemandingen, og det sidste svar på shows, freelanceren er fjernet fra. Hentes for sig, så svarene står uanset fane og
// side i listen nedenfor.
// ponytail: højst 200 kommende shows (API'ets største side); en freelancer har langt færre. Har en flere, siges det.
function Answers({ id }) {
  const { list, error } = useList(`/api/freelancers/${id}/shows?period=coming&limit=200`);
  const asked = list?.items.filter((s) => s.productionAt || s.answer) ?? [];
  if (error) return <ErrorText>{error}</ErrorText>;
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
      {list.total > list.items.length && (
        <p className="text-muted normal-case">
          Kun svarene på de første {list.items.length} af {list.total} kommende shows står her.
        </p>
      )}
    </Section>
  );
}

export default function FreelancerPage() {
  const { id } = useParams();
  const { list: freelancer, error } = useList(`/api/freelancers/${id}`);
  const shows = usePaged(`/api/freelancers/${id}/shows`, [['periode', 'period']]);
  const period = periods.find((p) => p.id === shows.filter('periode')) ?? periods[0];
  const pager = <Pager label="Freelancerens shows" page={shows.page} size={shows.size} total={shows.total} onPage={shows.setPage} />;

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
      <ErrorText>{error || shows.error}</ErrorText>

      {freelancer && <Answers id={id} />}
      {freelancer && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-semibold tracking-display normal-case">Shows</h2>
          <Tabs
            label="Periode"
            value={period.id}
            onChange={(next) => shows.setFilter('periode', next === 'coming' ? '' : next)}
            tabs={periods}
          />
          {shows.items === null && !shows.error && <p className="text-muted normal-case">Henter shows …</p>}
          {shows.items?.length === 0 && <EmptyState>Freelanceren er ikke knyttet til nogen {period.word}shows.</EmptyState>}
          {shows.items?.length > 0 && (
            <>
              {pager}
              <ShowTable label="Freelancerens shows" shows={shows.items} />
              {shows.total > shows.size && pager}
            </>
          )}
        </section>
      )}
    </>
  );
}
