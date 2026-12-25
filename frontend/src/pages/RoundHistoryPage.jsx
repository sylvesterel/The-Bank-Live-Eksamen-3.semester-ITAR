import { Link } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Pager from '../components/Pager.jsx';
import { MiniPipeline, outcomes, weekText } from '../components/RoundPipeline.jsx';
import Table, { LinkRow } from '../components/Table.jsx';
import { dueText } from '../format.js';
import { roundName, useAutomatic } from '../useMode.js';
import usePaged from '../usePaged.js';

// Form og tekst, ikke kun farve: fyldt mint = runden kom i mål, stiplet = den blev sprunget over, kryds = ikke løst.
// Ikke løst er ikke alert: det, der manglede, fortsatte i næste runde og kræver ikke handling her.
const looks = {
  done: { glyph: '■', className: 'bg-mint' },
  up_to_date: { glyph: '■', className: 'bg-mint' },
  skipped: { glyph: '○', className: 'border border-dashed border-ink' },
  unresolved: { glyph: '✕', className: 'border border-ink' },
};

// En åben runde viser sit trin; en lukket sit udfald og en eventuel begrundelse for at springe over (004 FR-005).
function Outcome({ round }) {
  if (!round.outcome) return <MiniPipeline activeStep={round.activeStep} />;
  const look = looks[round.outcome];
  return (
    <span className="flex flex-col items-start gap-1">
      <span className={`px-1.5 py-0.5 text-label whitespace-nowrap ${look.className}`}>
        <span aria-hidden="true">{look.glyph} </span>
        {outcomes[round.outcome]}
      </span>
      {round.note && <span className="max-w-prose whitespace-normal text-muted normal-case">"{round.note}"</span>}
    </span>
  );
}

// Alle runder, nyeste først og en side ad gangen, så man altid kan se bagud. Hele rækken åbner runden; linket er til
// tastatur og skærmlæser.
export default function RoundHistoryPage() {
  const { items: rounds, total, page, size, setPage, error } = usePaged('/api/rounds');
  const automatic = useAutomatic();
  const href = (round) => `/runde?runde=${round.id}`;

  return (
    <>
      <PageHead crumbs={[['/runde', roundName(automatic)]]} title="Historik" />
      <ErrorText>{error}</ErrorText>
      {rounds === null && !error && <p className="text-muted normal-case">Henter runder …</p>}
      {rounds?.length === 0 && <EmptyState>Der har ikke været en runde endnu.</EmptyState>}
      {rounds?.length > 0 && (
        <Table label="Runder" headers={['Uge', 'Åbnet', 'Udfald', 'Lukket']} framed>
          {rounds.map((round) => (
            <LinkRow key={round.id} to={href(round)}>
              <td className="normal-case">
                <Link to={href(round)} className="font-medium underline-offset-4 hover:underline">
                  {weekText(round)} · {round.weekStart.slice(0, 4)}
                </Link>
              </td>
              <td className="normal-case">{dueText(round.openedAt)}</td>
              <td>
                <Outcome round={round} />
              </td>
              <td className="normal-case">{round.closedAt ? dueText(round.closedAt) : '–'}</td>
            </LinkRow>
          ))}
        </Table>
      )}
      <Pager label="Runder" page={page} size={size} total={total} onPage={setPage} />
    </>
  );
}
