import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api.js';
import { useRun } from '../useList.js';
import Button, { quietLink } from './Button.jsx';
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

// Det, den produktionsansvarlige skal vide om showet for at vælge folk (FR-024); honoraret hører ikke til her. Det, der
// allerede står på rækken eller her (setup-tekst lig setuppet, noter lig venue), gentages ikke.
const details = (show) => {
  const said = new Set([show.setupName, show.venue, show.city]);
  return [show.setLength, show.stage, show.setupText, show.systemoneStatus, show.notes].filter((v) => v && !said.has(v)).join(' · ');
};

export const showAnchor = (id) => `show-${id}`;

// Et udfoldet shows bemanding (StaffingRow er rækken om det). Fejl og kvittering står her, ved den handling der gav
// dem, og rækken forbliver foldet ud, fordi siden styrer den.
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
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 normal-case">
          <span className="max-w-prose">{[show.setupName, details(show)].filter(Boolean).join(' · ')}</span>
          {/* Brødkrummen på showet fører tilbage hertil, ikke til showlisten */}
          <Link to={`/shows/${show.id}`} state={{ from: [pathname, from] }} className={`self-start ${quietLink}`}>
            Showside <span aria-hidden="true">→</span>
          </Link>
        </div>
        {show.state === 'approve' && (
          // Sekundær, så "Godkend alle" øverst er sidens eneste primære handling
          <Button variant="ghost" size="sm" onClick={approve}>
            Godkend freelancere <span aria-hidden="true">→</span>
          </Button>
        )}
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
    </div>
  );
}
