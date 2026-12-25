import { useOutletContext } from 'react-router';
import useList from './useList.js';

// Automatisk drift: SystemOne melder selv ændringer, så ingen uploader udtræk. null, til driften er kendt, så siden
// ikke når at invitere til en upload, der ikke findes.
export function useAutomatic() {
  const { list: settings, error } = useList('/api/settings');
  if (settings) return Boolean(settings.automatic);
  return error ? false : null;
}

// I automatisk drift er runden ikke længere ugentlig.
export const roundName = (automatic) => (automatic ? 'Runden' : 'Ugens runde');

// Spejler serverens regel, som afgør det (constitution III). isCoordinator: den ansvarlige koordinator og
// administratorerne. canResolve: hvem der lukker rettelser. I automatisk drift skriver en godkendelse direkte i
// SystemOne, og det gør kun administratorerne. Andre ser listerne uden handlinger, så de ikke møder en afvisning.
export function useCanResolve() {
  const me = useOutletContext();
  const { list: settings } = useList('/api/settings');
  const coordinator = settings?.responsibleCoordinator ?? null;
  const automatic = Boolean(settings?.automatic);
  const isAdmin = me.role === 'admin';
  const isCoordinator = isAdmin || coordinator?.id === me.id;
  return { canResolve: automatic ? isAdmin : isCoordinator, isCoordinator, coordinator, automatic };
}
