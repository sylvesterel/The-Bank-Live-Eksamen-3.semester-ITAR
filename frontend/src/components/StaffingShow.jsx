import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api.js';
import { dateText, dueText, place, weekday, who } from '../format.js';
import { useRun } from '../useList.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Notice from './Notice.jsx';
import ShowMembers from './ShowMembers.jsx';
import Tag from './Tag.jsx';

// Showets trin hos den produktionsansvarlige. Kun "Find afløser" er handling (alert), fordi en freelancer har sagt nej
// (FR-015); et show, der venter, er arbejde, ikke en fejl. Står også på showsiden.
export const showStates = {
  approve: { label: 'Til godkendelse', look: 'waiting' },
  send: { label: 'Klar til afsendelse', look: 'ready' },
  replace: { label: 'Find afløser', look: 'action' },
  sent: { label: 'Sendt', look: 'done' },
};

export function StaffingState({ state }) {
  const { label, look } = showStates[state];
  return <Tag look={look}>{label}</Tag>;
}

// Det, den produktionsansvarlige skal vide om showet for at vælge folk (FR-024); honoraret hører ikke til her.
const details = (show) => [show.setLength, show.stage, show.setupText, show.systemoneStatus, show.notes].filter(Boolean).join(' · ');

export const showAnchor = (id) => `show-${id}`;

// Et show med sine freelancere. Fejl og kvittering står på kortet, ved den handling der gav dem.
export default function StaffingShow({ artistId, show, reload, from }) {
  const [notice, setNotice] = useState('');
  const { run, error } = useRun(reload);
  const { pathname } = useLocation();
  const done = (text) => setNotice(text);

  async function approve() {
    setNotice('');
    const ok = await run(() => api(`/api/artists/${artistId}/staffing/approve`, { method: 'POST', body: { shows: [{ id: show.id, productionAt: show.productionAt }] } }));
    if (ok) setNotice('Showet er godkendt og kommer med i næste mail.');
  }

  return (
    <section
      id={showAnchor(show.id)}
      aria-label={`${dateText(show.startDate, show.endDate)} ${place(show)}`}
      className="flex scroll-mt-5 flex-col gap-4 border border-ink bg-paper p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 normal-case">
          {/* Brødkrummen på showet fører tilbage hertil, ikke til showlisten */}
          <Link to={`/shows/${show.id}`} state={{ from: [pathname, from] }} className="self-start font-display text-lg font-semibold hover:bg-mint">
            {weekday(show.startDate, show.endDate)} {dateText(show.startDate, show.endDate)}
          </Link>
          <span>{[show.timeText, place(show), show.setupName].filter(Boolean).join(' · ')}</span>
          {details(show) && <span className="max-w-prose text-muted">{details(show)}</span>}
        </div>
        <div className="flex flex-col items-end gap-2">
          <StaffingState state={show.state} />
          {show.state === 'approve' && (
            // Sekundær, så "Godkend alle" øverst er sidens eneste primære handling
            <Button variant="ghost" size="sm" onClick={approve}>
              Godkend freelancere <span aria-hidden="true">→</span>
            </Button>
          )}
          {show.approvedAt && (
            <span className="text-muted normal-case">
              Godkendt {dueText(show.approvedAt)} af {who(show.approvedBy)}
            </span>
          )}
        </div>
      </header>
      <ErrorText>{error}</ErrorText>
      <Notice>{notice}</Notice>
      <ShowMembers
        show={show}
        members={show.members}
        formerDeclines={show.formerDeclines}
        removals={show.removals}
        run={(request) => {
          setNotice('');
          return run(request);
        }}
        onDone={done}
      />
    </section>
  );
}
