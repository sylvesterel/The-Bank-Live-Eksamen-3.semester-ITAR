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

const factText = ([label, at, by]) => `${label} ${dueText(at)}${by !== undefined ? ` af ${who(by)}` : ''}`;

// Kun fakta om listen; der er ingen, når den bare er kopieret fra setuppet.
const originFacts = (show, staffing) =>
  [
    ['Låst ved afsendelse til agent', show.freelancersLockedAt, show.freelancersLockedBy],
    ['Ændret manuelt', show.freelancersEditedAt, show.freelancersEditedBy],
    ['Sendt til produktion', staffing?.productionAt],
    ['Freelancere godkendt', staffing?.approvedAt, staffing?.approvedBy],
  ]
    .filter(([, at]) => at)
    .sort(([, a], [, b]) => new Date(a) - new Date(b));

// Det seneste står på én dæmpet linje, de tidligere kan foldes ud, så forløbet ikke skubber tabellen ned.
function Origin({ facts }) {
  if (facts.length === 0) return null;
  const latest = factText(facts.at(-1));
  if (facts.length === 1) return <p className="text-muted normal-case">{latest}</p>;
  return (
    <details className="text-muted normal-case">
      <summary className="cursor-pointer">{latest}</summary>
      <ul className="flex flex-col gap-1 pt-1">
        {facts.slice(0, -1).reverse().map((fact) => (
          <li key={fact[0]}>{factText(fact)}</li>
        ))}
      </ul>
    </details>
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
  const facts = originFacts(show, staffing);

  return (
    <Section title="Freelancere">
      {/* Status, forløb og vejen til bemandingen på én linje over tabellen; tabellen er det, der arbejdes i. */}
      {(staffing?.state || facts.length > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          {staffing?.state && <StaffingState state={staffing.state} />}
          <Origin facts={facts} />
          {staffing?.state && (
            <Button
              as={Link}
              to={`/bemanding/${show.artistId}#${showAnchor(show.id)}`}
              state={{ from: [pathname, show.venue || 'Show'] }}
              variant="ghost"
              size="sm"
              className="ml-auto"
            >
              Åbn i bemanding <span aria-hidden="true">→</span>
            </Button>
          )}
        </div>
      )}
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
