import { useLocation, useNavigate } from 'react-router';
import PageHead from './PageHead.jsx';
import StaffingNumbers from './StaffingNumbers.jsx';
import Tabs from './Tabs.jsx';

const views = [
  { id: '/bemanding', label: 'Artister' },
  { id: '/bemanding/svar', label: 'Shows og svar' },
];

// Toppen af begge bemandingssider: tal for mine artister og fanerne mellem artisterne og svar-matrixen (004 US1, US4).
// mine er null, til listen er hentet; uden egne artister er der ingen tal at vise. scope er "Mine/Alle"-fanerne, som
// står på samme linje som visningerne, så siden ikke har to fanerækker oven på hinanden.
export default function StaffingHead({ mine, scope }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <PageHead title="Bemanding" />
      {mine?.length > 0 && <StaffingNumbers artists={mine} />}
      <div className="flex flex-wrap items-end gap-y-3">
        <div className="flex-1">
          <Tabs label="Bemandingens visninger" tabs={views} value={pathname} onChange={(to) => navigate(to)} />
        </div>
        {scope && <div className="flex-1 [&>[role=tablist]]:justify-end">{scope}</div>}
      </div>
    </>
  );
}
