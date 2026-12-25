import useList from '../../useList.js';
import CorrectionList from '../CorrectionList.jsx';
import ErrorText from '../ErrorText.jsx';
import Section from '../Section.jsx';

// Trin 6. Listen kan bruges, så snart der er agentrettelser; kun godkendelsen af trinnet venter på trin 5.
export default function AgentCorrectionsStep({ round, onChanged }) {
  const { list, error, load } = useList('/api/corrections', { poll: round.automatic });
  const corrections = list?.filter((c) => c.kind === 'agent' && c.roundId === round.id);

  return (
    <>
      <ErrorText>{error}</ErrorText>
      {list === null && !error && <p className="text-muted normal-case">Henter agentrettelser …</p>}
      {corrections?.length === 0 && (
        <p className="max-w-prose leading-relaxed text-muted normal-case">Agenterne har ingen åbne rettelser i runden.</p>
      )}
      {corrections?.length > 0 && (
        <Section label="Agentrettelser">
          {/* I en automatisk runde kan den sidste rettelse lukke trinnet eller hele runden, så kvitteringen står på siden */}
          <CorrectionList
            corrections={corrections}
            ownNotice={!round.automatic}
            onChanged={(notice) => Promise.all([load(), onChanged(round.automatic ? notice : undefined)])}
          />
        </Section>
      )}
    </>
  );
}
