import { Link, useOutletContext, useSearchParams } from 'react-router';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import { StaffingState } from '../components/StaffingShow.jsx';
import Table, { LinkRow } from '../components/Table.jsx';
import Tabs from '../components/Tabs.jsx';
import { dateText } from '../format.js';
import useList from '../useList.js';

// Afløsere først, fordi en freelancer har sagt nej; sendte shows er færdige, indtil nogen svarer.
const showOrder = ['replace', 'approve', 'send', 'sent'];
const answerTexts = [
  ['declined', 'kan ikke'],
  ['awaiting', 'afventer'],
  ['assumed', 'ledig (intet svar)'],
  ['accepted', 'kan'],
];

const needsWork = (a) => a.shows.replace + a.shows.approve + a.shows.send > 0;

function Counts({ artist }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1.5">
      {showOrder
        .filter((state) => artist.shows[state] > 0)
        .map((state) => (
          <span key={state} className="flex items-center gap-1.5">
            {artist.shows[state]} <StaffingState state={state} />
          </span>
        ))}
    </span>
  );
}

const answersText = (answers) =>
  answerTexts
    .filter(([key]) => answers[key] > 0)
    .map(([key, text]) => `${answers[key]} ${text}`)
    .join(' · ') || '–';

const tabs = [
  { id: 'mine', label: 'Mine' },
  { id: 'alle', label: 'Alle' },
];

// Hovedmenuens indgang til bemandingen: alle artister med kommende shows hos produktionen, så shows, der afventer svar,
// også kan findes, når der ingen opgave er. Den, der har noget at gøre, står først (003).
export default function StaffingListPage() {
  const me = useOutletContext();
  const [params, setParams] = useSearchParams();
  const { list: artists, error } = useList('/api/staffing');
  const mine = (artists ?? []).filter((a) => a.production?.id === me.id);
  // Uden egne artister er "Alle" det eneste, der giver mening at starte på
  const tab = params.get('vis') ?? (artists && mine.length === 0 ? 'alle' : 'mine');
  const shown = (tab === 'alle' ? artists ?? [] : mine).toSorted((a, b) => needsWork(b) - needsWork(a));

  return (
    <>
      <PageHead title="Bemanding" />
      <ErrorText>{error}</ErrorText>
      <Tabs
        label="Bemanding"
        tabs={tabs.map((t) => ({ ...t, label: artists ? `${t.label} (${(t.id === 'alle' ? artists : mine).length})` : t.label }))}
        value={tab}
        onChange={(id) => setParams({ vis: id })}
      />
      {!artists && !error && <p className="text-muted normal-case">Henter bemanding …</p>}
      {artists && shown.length === 0 && (
        <EmptyState>
          {tab === 'mine'
            ? 'Du er ikke produktionsansvarlig for nogen artist med kommende shows til bemanding.'
            : 'Ingen artister har kommende shows til bemanding. Shows kommer hertil, når koordinatoren sender en artist til produktion i ugens runde.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <Table label="Artister til bemanding" headers={['Artist', 'Produktionsansvarlig', 'Næste show', 'Shows', 'Freelancernes svar', '']} framed>
          {shown.map((a) => (
            <LinkRow key={a.id} to={`/bemanding/${a.id}`}>
              <td className="font-medium normal-case">{a.name}</td>
              <td className="normal-case">{a.production?.name ?? <span className="text-muted">Ingen</span>}</td>
              <td>{dateText(a.nextDate)}</td>
              <td className="whitespace-normal">
                <Counts artist={a} />
              </td>
              <td className="whitespace-normal text-muted normal-case">{answersText(a.answers)}</td>
              <td className="text-right">
                <Button as={Link} to={`/bemanding/${a.id}`} variant="ghost" size="sm">
                  {needsWork(a) ? 'Fortsæt' : 'Se'} <span aria-hidden="true">→</span>
                </Button>
              </td>
            </LinkRow>
          ))}
        </Table>
      )}
    </>
  );
}
