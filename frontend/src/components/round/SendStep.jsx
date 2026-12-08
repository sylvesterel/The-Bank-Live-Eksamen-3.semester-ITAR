import { useState } from 'react';
import { api } from '../../api.js';
import Button from '../Button.jsx';
import ErrorText from '../ErrorText.jsx';
import Section from '../Section.jsx';
import AgentSection from './AgentSection.jsx';

// Agenterne i navneorden, "Uden agent" sidst, så koordinatoren finder samme agent samme sted hver uge.
function sectionsOf(artists) {
  return [...Map.groupBy(artists, (a) => a.agent?.id ?? null).values()]
    .map((list) => ({ agent: list[0].agent, artists: list }))
    .sort((a, b) => !a.agent - !b.agent || (a.agent?.name ?? '').localeCompare(b.agent?.name ?? '', 'da'));
}

// Trin 4 sendes én agent ad gangen og er godkendt, når den sidste er sendt (005 FR-001–FR-003). Er intet klar, godkender
// én knap trinnet som før. Efter et svar hentes runden igen, også ved en fejl, fordi en anden fane kan have sendt.
export default function SendStep({ round, onChanged }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const step = round.steps.find((s) => s.key === 'send');
  const canSend = step.canApprove && !busy;
  const sections = sectionsOf(round.artists);
  const anyReady = round.artists.some((a) => a.ready);

  async function send(agentId) {
    setError('');
    setBusy(true);
    try {
      await api('/api/agent-checkups/send', { method: 'POST', body: agentId === undefined ? undefined : { agentId } });
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
    onChanged();
  }

  return (
    <Section label="Send til agenter">
      {step.status === 'active' && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-prose leading-relaxed normal-case">
            {anyReady ? 'Send til én agent ad gangen. Trinnet er godkendt, når den sidste er sendt.' : 'Ingen artister er klar til agenterne.'}
          </p>
          {!anyReady && (
            <Button disabled={!canSend} onClick={() => send()}>
              Send til agenter <span aria-hidden="true">→</span>
            </Button>
          )}
          {step.blockers.length > 0 && <span className="line-clamp-2 max-w-sm text-muted normal-case">{step.blockers.join(' · ')}</span>}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {sections.map(({ agent, artists }) => (
        <AgentSection
          key={agent?.id ?? 'none'}
          round={round}
          agent={agent}
          artists={artists}
          canSend={canSend}
          onSend={send}
          onError={setError}
        />
      ))}
    </Section>
  );
}
