import useList from '../../useList.js';
import CorrectionList from '../CorrectionList.jsx';
import ErrorText from '../ErrorText.jsx';

// Trin 6. Listen kan bruges, så snart der er agentrettelser; kun godkendelsen af trinnet venter på trin 5.
export default function AgentCorrectionsStep({ round, onChanged }) {
  const { list, error, load } = useList('/api/corrections');
  const corrections = list?.filter((c) => c.kind === 'agent' && c.roundId === round.id);

  return (
    <>
      <ErrorText>{error}</ErrorText>
      {list === null && !error && <p className="text-muted">Henter agentrettelser …</p>}
      {corrections?.length === 0 && (
        <p className="max-w-prose leading-relaxed text-muted normal-case">Agenterne har ingen åbne rettelser i runden.</p>
      )}
      {corrections?.length > 0 && (
        <section aria-label="Agentrettelser" className="border border-ink bg-paper p-7">
          <CorrectionList corrections={corrections} onChanged={() => Promise.all([load(), onChanged()])} />
        </section>
      )}
    </>
  );
}
