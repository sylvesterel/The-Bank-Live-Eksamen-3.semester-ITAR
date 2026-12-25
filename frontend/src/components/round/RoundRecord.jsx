import { dueText } from '../../format.js';
import useList from '../../useList.js';
import { roundName } from '../../useMode.js';
import ErrorText from '../ErrorText.jsx';
import { NavigationNotice } from '../Notice.jsx';
import PageHead from '../PageHead.jsx';
import RoundPipeline, { outcomeText, weekText } from '../RoundPipeline.jsx';
import RoundShows from './RoundShows.jsx';
import RoundTimeline from './RoundTimeline.jsx';
import RoundTotals from './RoundTotals.jsx';

const closedText = (round) =>
  `${outcomeText(round)} Lukket${round.closedBy ? ` af ${round.closedBy.name}` : ''}, ${dueText(round.closedAt)}.` +
  (round.note ? ` Begrundelse: "${round.note}"` : '') +
  (round.outcome === 'unresolved' ? ` Det, der manglede, fortsatte i ${round.automatic ? 'næste' : 'næste uges'} runde.` : '') +
  (round.outcome === 'skipped' ? ' Det, der ikke var sendt til produktion, går videre til næste runde.' : '');

// En lukket runde fra historikken: hvordan ugen gik, og ingen handlinger, da arbejdet nu hører til en ny runde (004 US3).
// Artisterne står kun én gang, under "Artister og shows", og ikke også som trinenes arbejdsflader.
export default function RoundRecord({ id }) {
  const { list: round, error } = useList(`/api/rounds/${id}`);

  return (
    <>
      <PageHead
        crumbs={[
          ['/runde', roundName(round?.automatic)],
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
          <RoundTotals totals={round.history.totals} automatic={round.automatic} />
          {/* Artisterne før tidslinjen: hvor de endte, betyder mere end rækkefølgen, det skete i. */}
          <RoundShows round={round} />
          <RoundTimeline round={round} />
        </>
      )}
    </>
  );
}
