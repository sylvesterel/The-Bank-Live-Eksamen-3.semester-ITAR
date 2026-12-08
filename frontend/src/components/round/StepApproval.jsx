import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';

// "Godkend trin" til sidehovedet. Knappen er kun sort, når trinnet kan godkendes. Det, der mangler, står under
// "Næste skridt" (stepBlockers), så sidehovedet ikke brydes op af en lang tekst ved knappen.
export default function StepApproval({ round, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const index = round.steps.findIndex((s) => s.status === 'active');
  const step = round.steps[index];
  const number = String(index + 1).padStart(2, '0');
  // byButton og confirm kommer fra serveren, som afgør begge (trin 1 og 4 godkendes af importen og "Send til agenter").
  if (!step?.byButton) return null;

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
          {step.confirm.join(' · ')}. De fortsætter i "Ret i SystemOne".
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
      <Button
        variant={step.canApprove ? 'primary' : 'ghost'}
        disabled={!step.canApprove}
        onClick={() => (step.confirm.length > 0 ? setConfirming(true) : approve(false))}
      >
        Godkend trin {number} <span aria-hidden="true">→</span>
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

// Det, der holder et trin med godkend-knap tilbage; trin uden knap viser selv deres ved deres egen handling.
export function stepBlockers(round) {
  const step = round.steps.find((s) => s.status === 'active');
  return step?.byButton && !step.canApprove ? step.blockers : [];
}
