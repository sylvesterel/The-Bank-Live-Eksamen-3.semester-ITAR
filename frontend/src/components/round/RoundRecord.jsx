import { dueText } from '../../format.js';
import useList from '../../useList.js';
import ErrorText from '../ErrorText.jsx';
import { NavigationNotice } from '../Notice.jsx';
import PageHead from '../PageHead.jsx';
import RoundPipeline, { outcomeText, weekText } from '../RoundPipeline.jsx';
import CheckupsStep from './CheckupsStep.jsx';

const closedText = (round) =>
  `${outcomeText(round)} Lukket${round.closedBy ? ` af ${round.closedBy.name}` : ''}, ${dueText(round.closedAt)}.`;

// En lukket runde fra historikken: kun det, der skete, og ingen handlinger, da arbejdet nu hører til en ny runde.
export default function RoundRecord({ id }) {
  const { list: round, error } = useList(`/api/rounds/${id}`);

  return (
    <>
      <PageHead
        crumbs={[
          ['/runde', 'Ugens runde'],
          ['/runde/historik', 'Historik'],
        ]}
        title={<>Runde {round && <span className="text-muted">{weekText(round)}</span>}</>}
        compact
      />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>
      {!round && !error && <p className="text-muted">Henter runden …</p>}
      {round && (
        <>
          <RoundPipeline round={round} />
          {round.closedAt && <p className="max-w-prose leading-relaxed normal-case">{closedText(round)}</p>}
          <CheckupsStep round={round} />
        </>
      )}
    </>
  );
}
