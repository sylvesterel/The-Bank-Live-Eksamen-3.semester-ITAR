import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import ArtistReview from '../components/ArtistReview.jsx';
import { quietLink, textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import AgentCorrectionsStep from '../components/round/AgentCorrectionsStep.jsx';
import ApprovalStep from '../components/round/ApprovalStep.jsx';
import ApproveRound, { awaitsApproval } from '../components/round/ApproveRound.jsx';
import AutomationPanel from '../components/round/AutomationPanel.jsx';
import CheckupsStep from '../components/round/CheckupsStep.jsx';
import CorrectionsStep from '../components/round/CorrectionsStep.jsx';
import ProductionStep from '../components/round/ProductionStep.jsx';
import RoundRecord from '../components/round/RoundRecord.jsx';
import SendStep from '../components/round/SendStep.jsx';
import SkipRound from '../components/round/SkipRound.jsx';
import StepApproval, { stepBlockers } from '../components/round/StepApproval.jsx';
import SyncStep from '../components/round/SyncStep.jsx';
import UploadStep from '../components/round/UploadStep.jsx';
import RoundPipeline, { outcomeText, weekText } from '../components/RoundPipeline.jsx';
import Tabs from '../components/Tabs.jsx';
import { dueText } from '../format.js';
import useList from '../useList.js';
import { roundName, useAutomatic } from '../useMode.js';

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
// En automatisk rundes fem trin: hentningen i stedet for upload, og én godkendelse i stedet for gennemgang og afsendelse.
const automaticSurfaces = { ...surfaces, upload: SyncStep, send: ApprovalStep };

// I automatisk drift kan flere runder åbne i samme uge, så fanen siger også hvornår
const tabText = (round, active) =>
  `${round === active ? 'Aktiv' : 'Opfølgning'} · ${weekText(round)}${round.automatic ? ` · åbnet ${dueText(round.openedAt)}` : ''}`;

export default function RoundPage() {
  const { list: data, error, load } = useList('/api/rounds/current', { poll: useAutomatic() === true });
  const [params, setParams] = useSearchParams();
  // Gemmer rundens id, så bekræftelsen ikke følger med til en anden runde i fanerne
  const [skipping, setSkipping] = useState(null);
  const automation = data?.automation;
  const rounds = data ? [data.active, ...data.followUp].filter(Boolean) : [];
  const wanted = params.get('runde');
  // En runde, der ikke er åben, vises skrivebeskyttet: fra historikken, eller lige efter at den er lukket.
  if (data && wanted && !rounds.some((r) => String(r.id) === wanted)) return <RoundRecord key={wanted} id={wanted} />;
  const round = rounds.find((r) => String(r.id) === wanted) ?? rounds[0];
  const activeKey = round?.steps.find((s) => s.status === 'active')?.key;
  const stepKey = round?.steps.some((s) => s.key === params.get('trin')) ? params.get('trin') : activeKey;
  const Surface = (round?.automatic ? automaticSurfaces : surfaces)[stepKey];
  const blockers = round ? stepBlockers(round) : [];

  // Runden holdes fast i URL'en, så den ikke skifter, når den efter afsendelse bliver en opfølgende runde.
  const reload = (notice) => {
    setParams(
      (p) => {
        p.set('runde', round.id);
        return p;
      },
      notice ? { state: { notice } } : undefined,
    );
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

  // Hentes før skiftet: uden runden i svaret ville siden vise den som en lukket runde
  const opened = async (id) => {
    await load();
    setParams({ runde: id }, { state: { notice: 'Runden er åbnet.' } });
  };

  return (
    <>
      <PageHead
        title={roundName(automation)}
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
            {/* Sjælden og uden for trinenes rækkefølge, så den står stille ved siden af trinnets knap */}
            {round && skipping !== round.id && (
              <button type="button" className={quietLink} onClick={() => setSkipping(round.id)}>
                Spring over
              </button>
            )}
            {awaitsApproval(round) && <ApproveRound key={round.id} round={round} onDone={approved} onStale={load} />}
            {round && <StepApproval key={`${round.id}-${activeKey}`} round={round} onDone={approved} />}
          </>
        }
      />
      {round && skipping === round.id && (
        <SkipRound round={round} onCancel={() => setSkipping(null)} onDone={() => approved('Runden er sprunget over.')} />
      )}
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>
      {automation?.problem && (
        <ErrorText>
          {/* Kan være et par sætninger, så den står som brødtekst */}
          <span className="block max-w-prose leading-relaxed normal-case">{automation.problem}</span>
        </ErrorText>
      )}
      {data === null && !error && <p className="text-muted normal-case">Henter runden …</p>}

      {automation && !data.active && <AutomationPanel automation={automation} onOpened={opened} onChanged={load} />}
      {automation && !round && data.latest && <p className="text-muted normal-case">{outcomeText(data.latest)}</p>}
      {data && !automation && !round && (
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
          tabs={rounds.map((r) => ({ id: r.id, label: tabText(r, data.active) }))}
        />
      )}

      {round && (
        <>
          <RoundPipeline round={round} current={stepKey} stepHref={(key) => `?runde=${round.id}&trin=${key}`} />
          {(round.next || blockers.length > 0) && (
            <div className="flex max-w-prose flex-col gap-1 leading-relaxed normal-case">
              {round.next && <p>Næste skridt: {round.next}</p>}
              {blockers.length > 0 && <p className="text-muted">Mangler før godkendelse: {blockers.join(' · ')}</p>}
            </div>
          )}
          {Surface && <Surface key={`${round.id}-${stepKey}`} round={round} automation={automation} onChanged={reload} />}
        </>
      )}
    </>
  );
}
