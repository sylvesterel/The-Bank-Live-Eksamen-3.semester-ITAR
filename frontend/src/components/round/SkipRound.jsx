import { useState } from 'react';
import { api } from '../../api.js';
import { useRun } from '../../useList.js';
import Confirm from '../Confirm.jsx';
import ErrorText from '../ErrorText.jsx';
import Field from '../Field.jsx';

// Hvad der sker med rundens rester, afhænger af, om den er sendt til agenterne (004 FR-002).
const consequence = (sent) =>
  sent
    ? 'Ændringer, agenten ikke har tjekket, står igen som godkendt og klar til at sende, og agentens opgave forsvinder. ' +
      'Tjekkede og videresendte artister flytter ind i næste runde, og artister sendt til produktion bliver i bemandingen.'
    : 'Ændringerne venter og kommer med i næste runde.';

// En runde kan springes over på ethvert trin (004 FR-001). Begrundelsen er valgfri og står i historikken.
export default function SkipRound({ round, onCancel, onDone }) {
  const [reason, setReason] = useState('');
  const { run, error } = useRun(onDone);
  const sent = round.steps.find((s) => s.key === 'send')?.status === 'done';

  const skip = () =>
    run(() => api(`/api/rounds/${round.id}/skip`, { method: 'POST', body: reason.trim() ? { reason: reason.trim() } : undefined }));

  return (
    <div data-editing className="flex flex-col gap-3">
      {/* Begrundelsen står i bekræftelsen og får fokus, så man skriver den, før man bekræfter */}
      <Confirm verb="Spring over" onConfirm={skip} onCancel={onCancel} autoFocus={false}>
        Spring runden over? Den lukkes som sprunget over. {consequence(sent)}
        <Field
          label="Begrundelse (valgfri)"
          as="textarea"
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          autoFocus
          className="mt-3"
        />
      </Confirm>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
