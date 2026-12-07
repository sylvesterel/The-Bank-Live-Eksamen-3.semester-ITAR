import { dueText } from '../../format.js';
import useList from '../../useList.js';
import ErrorText from '../ErrorText.jsx';
import { NavigationNotice } from '../Notice.jsx';
import PageHead from '../PageHead.jsx';
import RoundPipeline, { outcomeText, weekText } from '../RoundPipeline.jsx';
import CheckupsStep from './CheckupsStep.jsx';
import ProductionStep from './ProductionStep.jsx';
import RoundShows from './RoundShows.jsx';
import RoundTimeline from './RoundTimeline.jsx';
import RoundTotals from './RoundTotals.jsx';

const closedText = (round) =>
  `${outcomeText(round)} Lukket${round.closedBy ? ` af ${round.closedBy.name}` : ''}, ${dueText(round.closedAt)}.` +
  (round.note ? ` Begrundelse: "${round.note}"` : '') +
  (round.outcome === 'unresolved' ? ' Det, der manglede, fortsatte i næste uges runde.' : '') +
  (round.outcome === 'skipped' ? ' Det, der ikke var sendt til produktion, går videre til næste runde.' : '');

// En lukket runde fra historikken: hvordan ugen gik, og ingen handlinger, da arbejdet nu hører til en ny runde (004 US3).
// Artisterne til produktion står med, så vejen fra runden til bemandingen ikke forsvinder, når runden lukker.
export default function RoundRecord({ id }) {
  const { list: round, error } = useList(`/api/rounds/${id}`);

  return (
    <>
      <PageHead
        crumbs={[
          ['/runde', 'Ugens runde'],
          ['/runde/historik', 'Historik'],
        ]}
        title={round ? `Runde ${weekText(round)}` : 'Runde'}
        meta={round?.closedAt && closedText(round)}
      />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>
      {!round && !error && <p className="text-muted normal-case">Henter runden …</p>}
      {round && (
        <>
          <RoundPipeline round={round} />
          <RoundTotals totals={round.history.totals} />
          <RoundTimeline round={round} />
          <CheckupsStep round={round} />
          {round.artists.some((a) => a.productionAt) && <ProductionStep round={round} />}
          <RoundShows round={round} />
        </>
      )}
    </>
  );
}
