import { dueText } from '../../format.js';
import useList from '../../useList.js';
import ErrorText from '../ErrorText.jsx';
import { NavigationNotice } from '../Notice.jsx';
import PageHead from '../PageHead.jsx';
import RoundPipeline, { outcomeText, weekText } from '../RoundPipeline.jsx';
import CheckupsStep from './CheckupsStep.jsx';
import ProductionStep from './ProductionStep.jsx';

const closedText = (round) =>
  `${outcomeText(round)} Lukket${round.closedBy ? ` af ${round.closedBy.name}` : ''}, ${dueText(round.closedAt)}.` +
  (round.outcome === 'unresolved' ? ' Det, der manglede, fortsatte i næste uges runde.' : '');

// En lukket runde fra historikken: kun det, der skete, og ingen handlinger, da arbejdet nu hører til en ny runde.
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
          <CheckupsStep round={round} />
          {round.artists.some((a) => a.productionAt) && <ProductionStep round={round} />}
        </>
      )}
    </>
  );
}
