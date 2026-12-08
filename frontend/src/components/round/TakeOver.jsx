import { useNavigate, useOutletContext } from 'react-router';
import { api } from '../../api.js';
import { actionLink } from '../Button.jsx';

// 005 FR-006: koordinatoren overtager agentens tjek-up, fx når agenten svarer på papir. Kun den ansvarlige koordinator
// og administratorer; backend afgør det, så linket skjules kun for de andre. Bagefter åbnes tjek-up'en, hvor
// rettelserne fra papiret indtastes.
export default function TakeOver({ round, artist, onError }) {
  const me = useOutletContext();
  const navigate = useNavigate();
  if (me?.role !== 'admin' && round.assignee?.id !== me?.id) return null;

  async function takeOver() {
    onError('');
    try {
      await api(`/api/agent-checkups/${artist.artistId}/take-over`, { method: 'POST' });
    } catch (err) {
      onError(err.message);
      return;
    }
    const notice = `Du har overtaget tjek-up'en for ${artist.name}. Indtast rettelserne fra papiret, og godkend.`;
    navigate(`/opgaver/tjek-up/${artist.artistId}`, { state: { notice } });
  }

  return (
    <button type="button" aria-label={`Overtag tjek-up for ${artist.name}`} className={actionLink} onClick={takeOver}>
      Overtag
    </button>
  );
}
