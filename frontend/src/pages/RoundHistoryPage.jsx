import { Link, useNavigate } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import { MiniPipeline, outcomes, weekText } from '../components/RoundPipeline.jsx';
import Table from '../components/Table.jsx';
import { dueText } from '../format.js';
import useList from '../useList.js';

// Form og tekst, ikke kun farve: fyldt mint = runden kom i mål, stiplet = den blev sprunget over.
const looks = {
  done: { glyph: '■', className: 'bg-mint' },
  up_to_date: { glyph: '■', className: 'bg-mint' },
  skipped: { glyph: '○', className: 'border border-dashed border-ink' },
};

// En åben runde viser sit trin; en lukket sit udfald.
function Outcome({ round }) {
  if (!round.outcome) return <MiniPipeline activeStep={round.activeStep} />;
  const look = looks[round.outcome];
  return (
    <span className={`px-1.5 py-0.5 text-label whitespace-nowrap ${look.className}`}>
      <span aria-hidden="true">{look.glyph} </span>
      {outcomes[round.outcome]}
    </span>
  );
}

// Alle runder, nyeste først, så man altid kan se bagud. Hele rækken åbner runden; linket er til tastatur og skærmlæser.
export default function RoundHistoryPage() {
  const navigate = useNavigate();
  const { list: rounds, error } = useList('/api/rounds');
  const href = (round) => `/runde?runde=${round.id}`;

  return (
    <>
      <PageHead crumbs={[['/runde', 'Ugens runde']]} title="Historik" compact />
      <ErrorText>{error}</ErrorText>
      {rounds === null && !error && <p className="text-muted">Henter runder …</p>}
      {rounds?.length === 0 && <EmptyState>Der har ikke været en runde endnu.</EmptyState>}
      {rounds?.length > 0 && (
        <div className="border border-ink bg-paper px-7 pb-7">
          <Table label="Runder" headers={['Uge', 'Åbnet', 'Udfald', 'Lukket']}>
            {rounds.map((round) => (
              <tr key={round.id} onClick={() => navigate(href(round))} className="cursor-pointer hover:bg-soft">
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
              </tr>
            ))}
          </Table>
        </div>
      )}
    </>
  );
}
