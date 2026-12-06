import { Navigate, Outlet, useLocation } from 'react-router';
import useMe from './useMe.js';

const homeFor = (me) => (me.kind === 'freelancer' ? '/mine-shows' : '/');

// Kun UX: backend afviser alt uden adgang uanset hvad frontend viser.
export default function RequireUser({ kind, role }) {
  const { me, loading } = useMe();
  const { pathname, search } = useLocation();
  if (loading) return null;
  // Login fører tilbage hertil, så linket i en mail (fx /mine-shows?artist=3) virker efter koden.
  if (!me) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  if (me.kind !== kind || (role && me.role !== role)) return <Navigate to={homeFor(me)} replace />;
  return <Outlet context={me} />;
}
