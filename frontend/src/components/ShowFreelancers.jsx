import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { dueText, who } from '../format.js';
import { useRun } from '../useList.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import Section from './Section.jsx';
import ShowMembers from './ShowMembers.jsx';
import { showAnchor, StaffingState } from './StaffingShow.jsx';

// Kun fakta om listen; intet vises, når den bare er kopieret fra setuppet.
function Origin({ show }) {
  const { staffing } = show;
  const facts = [
    ['Låst ved afsendelse til agent', show.freelancersLockedAt, show.freelancersLockedBy],
    ['Ændret manuelt', show.freelancersEditedAt, show.freelancersEditedBy],
    ['Sendt til produktion', staffing?.productionAt],
    ['Freelancere godkendt', staffing?.approvedAt, staffing?.approvedBy],
  ].filter(([, at]) => at);
  if (facts.length === 0) return null;
  return (
    <dl className="grid gap-x-6 gap-y-1 normal-case sm:grid-cols-[auto_1fr]">
      {facts.map(([label, at, by]) => (
        <div key={label} className="contents">
          <dt className="text-label text-muted uppercase">{label}</dt>
          <dd>
            {dueText(at)}
            {by !== undefined && ` af ${who(by)}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Showets freelancere med svar. Når showet er hos produktionen, står bemandingens status her med vej tilbage til
// bemandingen, så showsiden og bemandingen er samme sandhed (003 FR-026).
export default function ShowFreelancers({ show, reload }) {
  const [notice, setNotice] = useState('');
  const { run, error } = useRun(reload);
  const { pathname } = useLocation();
  const { staffing } = show;
  const answers = new Map(staffing?.members.map((m) => [m.freelancerId, m]));
  // Showets egen liste er sandheden for hvem; svaret kommer fra bemandingen
  const members = show.members.map((m) => ({ ...answers.get(m.freelancerId), ...m }));

  return (
    <Section title="Freelancere">
      {staffing?.state && (
        <div className="flex flex-wrap items-center gap-3">
          <StaffingState state={staffing.state} />
          <Button
            as={Link}
            to={`/bemanding/${show.artistId}#${showAnchor(show.id)}`}
            state={{ from: [pathname, show.venue || 'Show'] }}
            variant="ghost"
            size="sm"
          >
            Åbn i bemanding <span aria-hidden="true">→</span>
          </Button>
        </div>
      )}
      <Origin show={show} />
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <ShowMembers
        show={show}
        members={members}
        formerDeclines={staffing?.formerDeclines}
        removals={staffing?.removals}
        run={(request) => {
          setNotice('');
          return run(request);
        }}
        onDone={setNotice}
      />
    </Section>
  );
}
