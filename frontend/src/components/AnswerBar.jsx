import { useState } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import Button from './Button.jsx';
import ErrorText from './ErrorText.jsx';
import Field from './Field.jsx';

// Valgte shows besvares samlet: "Kan" med det samme, "Kan ikke" først med en begrundelse (FR-010). Bjælken står
// fast i bunden, så svaret kan gives uden at rulle tilbage, uanset hvor langt nede det sidste valg blev truffet.
export default function AnswerBar({ chosen, run, error, onDone, onClear }) {
  const [declining, setDeclining] = useState(false);
  if (chosen.length === 0) return null;
  const count = chosen.length === 1 ? 'det valgte show' : `dine ${chosen.length} valgte shows`;

  async function send(answer, reason) {
    const ok = await run(() => api('/api/my/answers', { method: 'POST', body: { showIds: chosen, answer, ...(reason && { reason }) } }));
    if (!ok) return;
    setDeclining(false);
    onDone(`Dit svar er gemt for ${plural(chosen.length, 'show', 'shows')}.`);
  }

  function decline(event) {
    event.preventDefault();
    send('declined', new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-5 flex flex-col gap-3 border-t border-ink bg-paper p-4 normal-case md:mx-0 md:border">
      {declining ? (
        <form onSubmit={decline} className="flex flex-col gap-4 md:flex-row md:items-end">
          <Field label={`Hvorfor kan du ikke? Gælder ${count}`} name="reason" required maxLength={500} pattern=".*\S.*" autoFocus className="md:min-w-96" />
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Button type="submit" className="min-h-11">
              Send <span aria-hidden="true">→</span>
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setDeclining(false)}>
              Tilbage
            </Button>
          </div>
        </form>
      ) : (
        <>
          <span className="flex flex-wrap items-baseline justify-between gap-3">
            <span className="font-medium">Svar for {count}</span>
            <Button variant="ghost" size="sm" className="border-transparent" onClick={onClear}>
              Fravælg alle
            </Button>
          </span>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Button className="min-h-11" onClick={() => send('accepted')}>
              Kan <span aria-hidden="true">✓</span>
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setDeclining(true)}>
              Kan ikke <span aria-hidden="true">✕</span>
            </Button>
          </div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
