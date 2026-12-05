import { Link } from 'react-router';
import CorrectionList from '../components/CorrectionList.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import useList from '../useList.js';

// Hver rettelse står ét sted (FR-020): koordinatorens hører til den aktive rundes trin 3, indtil det er godkendt,
// og agentens til den runde, tjek-up'en hørte til. Resten står her.
function outsideRounds(corrections, rounds) {
  if (!rounds) return corrections;
  const openIds = new Set([rounds.active, ...rounds.followUp].filter(Boolean).map((r) => r.id));
  const step3Open = rounds.active?.steps.some((s) => s.key === 'corrections' && s.status !== 'done');
  return corrections.filter((c) => (c.kind === 'agent' ? !openIds.has(c.roundId) : !step3Open));
}

export default function CorrectionsPage() {
  const { list: all, error, load } = useList('/api/corrections');
  // Uden runder (eller hvis de ikke kan hentes) vises alle rettelser hellere end ingen.
  const { list: rounds, load: loadRounds } = useList('/api/rounds/current');
  const corrections = all && outsideRounds(all, rounds);

  return (
    <>
      <Link to="/opgaver" className="self-start text-label text-muted hover:text-ink">
        <span aria-hidden="true">← </span>Opgaver
      </Link>
      <PageHead title="Ret i SystemOne" compact />
      <ErrorText>{error}</ErrorText>
      {corrections === null && !error && <p className="text-muted">Henter rettelser …</p>}
      {corrections?.length === 0 && <EmptyState>Der er ingen åbne rettelser uden for ugens runde.</EmptyState>}
      {corrections?.length > 0 && (
        <section className="border border-ink bg-paper p-7">
          <CorrectionList corrections={corrections} onChanged={() => Promise.all([load(), loadRounds()])} />
        </section>
      )}
    </>
  );
}
