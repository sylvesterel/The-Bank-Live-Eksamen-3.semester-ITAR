import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { api } from '../../api.js';
import { plural } from '../../format.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';

// En automatisk runde venter på koordinatoren, til hele runden er godkendt på én gang.
export const awaitsApproval = (round) =>
  Boolean(round?.automatic) && round.steps.some((s) => s.key === 'send' && s.status === 'active');

// Koordinatorens ene godkendelse. changesVersion siger, hvad der blev set, så ændringer, der kommer imens, aldrig bliver
// sendt usete; serveren afviser, og siden henter dem.
export default function ApproveRound({ round, onDone, onStale }) {
  const me = useOutletContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const step = round.steps.find((s) => s.key === 'send');

  if (me.role !== 'admin' && round.assignee?.id !== me.id) {
    return <span className="text-muted normal-case">Venter på godkendelse: {round.assignee.name}</span>;
  }

  async function approve() {
    setBusy(true);
    setError('');
    try {
      await api(`/api/rounds/${round.id}/approve`, { method: 'POST', body: { changesVersion: round.changesVersion } });
    } catch (err) {
      setError(err.message);
      if (err.status === 409) await onStale();
      setBusy(false);
      return;
    }
    await onDone('Runden er godkendt og sendt til agenterne.');
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <ErrorText>{error}</ErrorText>
      <Button disabled={!step.canApprove || busy} onClick={approve}>
        {busy ? 'Sender til agenter …' : `Godkend og send til agenter (${plural(round.artists.length, 'artist', 'artister')})`}{' '}
        <span aria-hidden="true">→</span>
      </Button>
    </div>
  );
}
