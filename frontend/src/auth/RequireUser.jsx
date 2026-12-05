import { Navigate, Outlet } from 'react-router';
import useMe from './useMe.js';

const homeFor = (me) => (me.kind === 'freelancer' ? '/mine-shows' : '/');

// Kun UX: backend afviser alt uden adgang uanset hvad frontend viser.
export default function RequireUser({ kind, role }) {
  const { me, loading } = useMe();
  if (loading) return null;
  if (!me) return <Navigate to="/login" replace />;
  if (me.kind !== kind || (role && me.role !== role)) return <Navigate to={homeFor(me)} replace />;
  return <Outlet context={me} />;
}
