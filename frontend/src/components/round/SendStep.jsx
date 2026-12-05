import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import { MissingAgent } from './ArtistState.jsx';

// Svaret har kun id'er; navnene står allerede i rundens artister.
function SentResult({ artists, round }) {
  const names = Object.fromEntries(round.artists.map((a) => [a.artistId, a.name]));
  if (artists.length === 0) return <p className="normal-case">Ingen artister var klar til agenterne.</p>;
  return (
    <ul className="flex flex-col">
      {artists.map((a) => (
        <li key={a.artistId} className="flex flex-wrap items-center justify-between gap-2 border-b border-soft py-2">
          <span className="font-medium normal-case">{names[a.artistId] ?? `Artist ${a.artistId}`}</span>
          {a.missingAgent ? (
            <MissingAgent artistId={a.artistId} />
          ) : (
            <span className="bg-mint px-1.5 py-0.5 text-label">■ Sendt til agent</span>
          )}
        </li>
      ))}
    </ul>
  );
}

// Trin 4 godkendes af "Send til agenter". Artister, der ikke er klar, venter uden at blokere de andre (FR-024).
export default function SendStep({ round, onChanged }) {
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');
  const step = round.steps.find((s) => s.key === 'send');
  const ready = round.artists.filter((a) => a.state === 'approved');
  const blocked = step.status !== 'active' || step.blockers.length > 0;

  async function send() {
    setError('');
    try {
      const result = await api('/api/agent-checkups/send', { method: 'POST' });
      setSent(result.artists);
    } catch (err) {
      setError(err.message);
      return;
    }
    onChanged();
  }

  return (
    <section className="flex flex-col gap-5 border border-ink bg-paper p-7">
      {!sent && (
        <>
          <p className="max-w-prose leading-relaxed normal-case">
            {ready.length === 1 ? '1 artist er klar' : `${ready.length} artister er klar`} til agenternes tjek-up. Hver agent
            får én mail med et link. En artist uden agent sendes uden mail, til du har valgt en agent.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={blocked} onClick={send}>
              Send til agenter <span aria-hidden="true">→</span>
            </Button>
            {step.blockers.length > 0 && <span className="line-clamp-2 max-w-sm text-muted normal-case">{step.blockers.join(' · ')}</span>}
          </div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
      {sent && <SentResult artists={sent} round={round} />}
    </section>
  );
}
