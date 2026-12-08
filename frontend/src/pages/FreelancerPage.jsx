import { Link, useParams } from 'react-router';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import ShowTable from '../components/ShowTable.jsx';
import { MemberAnswer } from '../components/AnswerState.jsx';
import { Status } from '../components/Table.jsx';
import Tabs from '../components/Tabs.jsx';
import { dueText } from '../format.js';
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

// Svaret står i showlisten, så hvert show kun står én gang. Shows uden for produktionen er ikke spurgt endnu og står
// tomme; et show, freelanceren er fjernet fra, viser det sidste svar.
const answer = {
  header: 'Svar',
  cell: (s) =>
    (s.productionAt || s.answer) && (
      <div className="max-w-72">{s.member ? <MemberAnswer member={s.member} /> : <FormerAnswer answer={s.answer} />}</div>
    ),
};

// Rollen står én gang foran de setups, freelanceren har den på, i stedet for efter hvert setup.
function Setups({ setups }) {
  return Object.entries(Object.groupBy(setups, (s) => s.relation)).map(([relation, list]) => (
    <span key={relation}>
      <span className="text-label text-muted uppercase">{relation} </span>
      {list.map((s, i) => (
        <span key={s.setupId}>
          {i > 0 && ', '}
          <Link to={`/artister/${s.artistId}`} className={textLink}>
            {s.systemoneName}
          </Link>
        </span>
      ))}
    </span>
  ));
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
              {/* Kontakt på første linje, setups på deres egen, så de to slags oplysninger ikke løber sammen. */}
              {freelancer.setups.length > 0 && (
                <span className="flex w-full flex-wrap gap-x-5 gap-y-1">
                  <Setups setups={freelancer.setups} />
                </span>
              )}
            </>
          )
        }
      />
      <NavigationNotice />
      <ErrorText>{error || shows.error}</ErrorText>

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
              <ShowTable label="Freelancerens shows" shows={shows.items} extra={answer} />
              {shows.total > shows.size && pager}
            </>
          )}
        </section>
      )}
    </>
  );
}
