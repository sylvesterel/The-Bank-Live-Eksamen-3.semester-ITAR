import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';

// Trin 1 og 4 godkendes af importens "OK" og af "Send til agenter", ikke her.
const approvable = ['review', 'corrections', 'checkups', 'agentCorrections'];

// "Godkend trin" til sidehovedet. Knappen er kun sort, når trinnet kan godkendes; ellers står det, der mangler.
export default function StepApproval({ round, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const index = round.steps.findIndex((s) => s.status === 'active');
  const step = round.steps[index];
  const number = String(index + 1).padStart(2, '0');
  if (!step || !approvable.includes(step.key)) return null;

  // Rettelser, der ikke er rettet i SystemOne, fortsætter i opgaven "Ret i SystemOne"; det bekræftes før godkendelsen.
  const open = step.key === 'corrections' ? round.artists.filter((a) => a.counts.corrections > 0) : [];
  const openCount = open.reduce((sum, a) => sum + a.counts.corrections, 0);

  async function approve(confirm) {
    setError('');
    try {
      await api(`/api/rounds/${round.id}/steps/${step.key}/approve`, { method: 'POST', body: confirm ? { confirm } : {} });
    } catch (err) {
      setError(err.message);
      return;
    }
    setConfirming(false);
    onDone(`Trin ${number} er godkendt.`);
  }

  if (confirming) {
    return (
      <div className="flex max-w-xl flex-wrap items-center justify-end gap-3">
        <span className="normal-case">
          {openCount === 1 ? '1 rettelse fortsætter' : `${openCount} rettelser fortsætter`} i "Ret i SystemOne".
        </span>
        <Button onClick={() => approve(true)}>
          Godkend alligevel <span aria-hidden="true">→</span>
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(false)}>
          Annullér
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }

  return (
    <div className="flex max-w-xl flex-wrap items-center justify-end gap-3">
      {!step.canApprove && step.blockers.length > 0 && (
        <span className="line-clamp-2 max-w-sm text-muted normal-case">{step.blockers.join(' · ')}</span>
      )}
      <Button
        variant={step.canApprove ? 'primary' : 'ghost'}
        disabled={!step.canApprove}
        onClick={() => (open.length > 0 ? setConfirming(true) : approve(false))}
      >
        Godkend trin {number} <span aria-hidden="true">→</span>
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
