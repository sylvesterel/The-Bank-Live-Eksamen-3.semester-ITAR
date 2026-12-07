import { useLocation, useNavigate } from 'react-router';
import PageHead from './PageHead.jsx';
import StaffingNumbers from './StaffingNumbers.jsx';
import Tabs from './Tabs.jsx';

const views = [
  { id: '/bemanding', label: 'Artister' },
  { id: '/bemanding/svar', label: 'Shows og svar' },
];

// Toppen af begge bemandingssider: tal for mine artister og fanerne mellem artisterne og svar-matrixen (004 US1, US4).
// mine er null, til listen er hentet; uden egne artister er der ingen tal at vise.
export default function StaffingHead({ mine }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <PageHead title="Bemanding" />
      {mine?.length > 0 && <StaffingNumbers artists={mine} />}
      <Tabs label="Bemandingens visninger" tabs={views} value={pathname} onChange={(to) => navigate(to)} />
    </>
  );
}
