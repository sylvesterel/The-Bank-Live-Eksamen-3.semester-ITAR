import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api.js';
import ArtistReview from '../components/ArtistReview.jsx';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import AgentCorrectionsStep from '../components/round/AgentCorrectionsStep.jsx';
import CheckupsStep from '../components/round/CheckupsStep.jsx';
import CorrectionsStep from '../components/round/CorrectionsStep.jsx';
import ProductionStep from '../components/round/ProductionStep.jsx';
import RoundRecord from '../components/round/RoundRecord.jsx';
import SendStep from '../components/round/SendStep.jsx';
import StepApproval from '../components/round/StepApproval.jsx';
import UploadStep from '../components/round/UploadStep.jsx';
import RoundPipeline, { outcomeText, weekText } from '../components/RoundPipeline.jsx';
import Tabs from '../components/Tabs.jsx';
import useList from '../useList.js';

// Hvert trin har sin egen arbejdsflade (trin 2 er gennemgangen alene).
const surfaces = {
  upload: UploadStep,
  review: ArtistReview,
  corrections: CorrectionsStep,
  send: SendStep,
  checkups: CheckupsStep,
  agentCorrections: AgentCorrectionsStep,
  production: ProductionStep,
};

// Kan kun springes over, før der er sendt til agenterne (FR-033); afventende ændringer venter til næste runde.
function SkipRound({ round, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  async function skip() {
    setError('');
    try {
      await api(`/api/rounds/${round.id}/skip`, { method: 'POST' });
    } catch (err) {
      setError(err.message);
      return;
    }
    onDone();
  }

  if (!confirming) {
    return (
      <Button variant="ghost" onClick={() => setConfirming(true)}>
        Spring over
      </Button>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-3">
      <span className="normal-case">Spring runden over? Ændringerne venter til næste runde.</span>
      <Button variant="ghost" onClick={skip}>
        Spring over
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Annullér
      </Button>
      <ErrorText>{error}</ErrorText>
    </span>
  );
}

export default function RoundPage() {
  const { list: data, error, load } = useList('/api/rounds/current');
  const [params, setParams] = useSearchParams();
  const rounds = data ? [data.active, ...data.followUp].filter(Boolean) : [];
  const wanted = params.get('runde');
  // En runde, der ikke er åben, vises skrivebeskyttet: fra historikken, eller lige efter at den er lukket.
  if (data && wanted && !rounds.some((r) => String(r.id) === wanted)) return <RoundRecord key={wanted} id={wanted} />;
  const round = rounds.find((r) => String(r.id) === wanted) ?? rounds[0];
  const activeKey = round?.steps.find((s) => s.status === 'active')?.key;
  const stepKey = round?.steps.some((s) => s.key === params.get('trin')) ? params.get('trin') : activeKey;
  const Surface = surfaces[stepKey];
  const canSkip = round && round === data.active && round.steps.find((s) => s.key === 'send')?.status !== 'done';

  // Runden holdes fast i URL'en, så den ikke skifter, når den efter afsendelse bliver en opfølgende runde.
  const reload = () => {
    setParams((p) => {
      p.set('runde', round.id);
      return p;
    });
    return load();
  };
  // Efter en godkendelse viser siden det nye aktive trin med en kvittering.
  const approved = (notice) => {
    setParams(
      (p) => {
        p.set('runde', round.id);
        p.delete('trin');
        return p;
      },
      { state: { notice } },
    );
    return load();
  };

  return (
    <>
      <PageHead
        title="Ugens runde"
        meta={
          <>
            {round && <span className="inline-block first-letter:uppercase">{weekText(round)}</span>}
            {round?.assignee && <span className="text-muted">· Ansvarlig: {round.assignee.name}</span>}
            <Link to="/runde/historik" className="text-label text-muted uppercase hover:text-ink">
              Historik <span aria-hidden="true">→</span>
            </Link>
          </>
        }
        action={
          <>
            {canSkip && <SkipRound key={round.id} round={round} onDone={() => approved('Runden er sprunget over.')} />}
            {round && <StepApproval key={`${round.id}-${activeKey}`} round={round} onDone={approved} />}
          </>
        }
      />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>
      {data === null && !error && <p className="text-muted normal-case">Henter runden …</p>}

      {data && !round && (
        <EmptyState>
          {data.latest && `${outcomeText(data.latest)} `}
          Der er ingen åben runde. En ny åbner af sig selv i næste uge, eller når du{' '}
          <Link to="/shows/import" className={textLink}>
            importerer et udtræk →
          </Link>
        </EmptyState>
      )}

      {rounds.length > 1 && (
        <Tabs
          label="Runder"
          value={round.id}
          onChange={(id) => setParams({ runde: id })}
          tabs={rounds.map((r) => ({ id: r.id, label: `${r === data.active ? 'Aktiv' : 'Opfølgning'} · ${weekText(r)}` }))}
        />
      )}

      {round && (
        <>
          <RoundPipeline round={round} current={stepKey} stepHref={(key) => `?runde=${round.id}&trin=${key}`} />
          {round.next && <p className="max-w-prose leading-relaxed normal-case">Næste skridt: {round.next}</p>}
          {Surface && <Surface key={`${round.id}-${stepKey}`} round={round} onChanged={reload} />}
        </>
      )}
    </>
  );
}
