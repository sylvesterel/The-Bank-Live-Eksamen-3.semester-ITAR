import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router';
import Button, { textLink } from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import Overdue from '../components/Overdue.jsx';
import PageHead from '../components/PageHead.jsx';
import { MiniPipeline, weekText } from '../components/RoundPipeline.jsx';
import Table, { LinkRow } from '../components/Table.jsx';
import Tabs from '../components/Tabs.jsx';
import { plural } from '../format.js';
import useList from '../useList.js';

const taskTypes = {
  round: {
    title: (t) => (t.round.followUp ? 'Opfølgning på ugens runde' : 'Ugens runde'),
    to: (t) => `/runde?runde=${t.round.id}`,
  },
  corrections: { title: () => 'Ret i SystemOne', to: () => '/opgaver/ret' },
  missingShows: { title: () => 'Opret manglende shows i SystemOne', to: () => '/opgaver/ret' },
  // Uden agent er koordinatorens opgave at vælge en; tjek-up'en sendes først til agenten derefter.
  checkup: {
    title: (t) => (t.missingAgent ? `Vælg agent: ${t.artist.name}` : `Tjek-up: ${t.artist.name}`),
    to: (t) => (t.missingAgent ? `/artister/${t.artist.id}/rediger` : `/opgaver/tjek-up/${t.artist.id}`),
  },
  // Som tjek-up: uden produktionsansvarlig er koordinatorens opgave at vælge en.
  staffing: {
    title: (t) => (t.missingProduction ? `Vælg produktionsansvarlig: ${t.artist.name}` : `Bemanding: ${t.artist.name}`),
    to: (t) => (t.missingProduction ? `/artister/${t.artist.id}/rediger` : `/bemanding/${t.artist.id}`),
  },
  declines: { title: (t) => `Se afvisninger: ${t.artist.name}`, to: (t) => `/bemanding/${t.artist.id}` },
};

// Titel og link per opgave; Overblik viser de samme opgaver under "Kræver dig". from er siden, opgaven blev åbnet fra,
// så fx redigeringen af en artist sender tilbage dertil efter gem.
export const taskLink = (task, from) => ({
  title: taskTypes[task.type].title(task),
  to: taskTypes[task.type].to(task),
  state: { from },
});
export const taskKey = (task) => `${task.type}-${task.round?.id ?? task.artist?.id ?? ''}`;

function Details({ task }) {
  if (task.type === 'round') {
    const overdue = task.overdueCheckups?.length ?? 0;
    return (
      <span className="flex flex-wrap items-center gap-3">
        <MiniPipeline activeStep={task.round.activeStep} />
        {/* En overskredet tjek-up kræver handling og får derfor alert-farven. */}
        {overdue > 0 && (
          <span className="bg-alert px-1.5 py-0.5 text-label text-ink">{plural(overdue, 'overskreden tjek-up', 'overskredne tjek-ups')}</span>
        )}
      </span>
    );
  }
  const text = [
    task.counts.changes != null && plural(task.counts.changes, 'ændring', 'ændringer'),
    task.counts.corrections != null && plural(task.counts.corrections, 'rettelse', 'rettelser'),
    task.counts.missingShows != null && plural(task.counts.missingShows, 'manglende show', 'manglende shows'),
    task.counts.shows != null && plural(task.counts.shows, 'show til bemanding', 'shows til bemanding'),
    task.counts.declines != null && plural(task.counts.declines, 'afvisning', 'afvisninger'),
  ]
    .filter(Boolean)
    .join(' · ');
  return <span className="text-muted normal-case">{text}</span>;
}

export const Due = ({ task }) => <Overdue at={task.dueAt} overdue={task.overdue} />;

function TaskTable({ label, tasks }) {
  const { search } = useLocation();
  return (
    <Table label={label} headers={['Opgave', 'Ansvarlig', 'Frist', '']} framed>
      {tasks.map((task) => {
        const { title, to, state } = taskLink(task, [`/opgaver${search}`, 'Opgaver']);
        return (
          <LinkRow key={taskKey(task)} to={to} state={state}>
            <td className="normal-case">
              <span className="block font-medium">{title}</span>
              <Details task={task} />
            </td>
            <td className="normal-case">{task.assignee.name}</td>
            <td>
              <Due task={task} />
            </td>
            <td className="text-right">
              {/* Den eneste knap i en tabelrække, fordi rækken er en opgave. */}
              <Button as={Link} to={to} state={state} variant="ghost" size="sm">
                Fortsæt <span aria-hidden="true">→</span>
              </Button>
            </td>
          </LinkRow>
        );
      })}
    </Table>
  );
}

// Agentens godkendte tjek-ups kan stadig rettes, indtil koordinatoren sender artisten videre (trin 5).
function ApprovedByMe({ me }) {
  const { list: data } = useList('/api/rounds/current');
  const rows = data
    ? [data.active, ...data.followUp]
        .filter(Boolean)
        .flatMap((round) => round.artists.filter((a) => a.state === 'checked' && a.agent?.id === me.id).map((artist) => ({ round, artist })))
    : [];
  if (rows.length === 0) return null;
  return (
    <Table label="Godkendt af mig" headers={['Godkendt af mig', 'Runde', '']} framed>
      {rows.map(({ round, artist: a }) => (
        <LinkRow key={`${round.id}-${a.artistId}`} to={`/opgaver/tjek-up/${a.artistId}`}>
          <td className="normal-case">
            <span className="font-medium">{a.name}</span>
          </td>
          <td className="normal-case">{weekText(round)}</td>
          <td className="text-right">
            <Button as={Link} to={`/opgaver/tjek-up/${a.artistId}`} variant="ghost" size="sm">
              Ret <span aria-hidden="true">→</span>
            </Button>
          </td>
        </LinkRow>
      ))}
    </Table>
  );
}

const tabs = [
  { id: 'mine', label: 'Mine' },
  { id: 'alle', label: 'Alle' },
];

export default function TasksPage() {
  const me = useOutletContext();
  const [params, setParams] = useSearchParams();
  const { list: tasks, error } = useList('/api/tasks');
  const { list: settings } = useList('/api/settings');
  const tab = params.get('vis') === 'alle' ? 'alle' : 'mine';
  const shown = tab === 'alle' ? tasks : tasks?.filter((t) => t.mine);

  return (
    <>
      <PageHead title="Opgaver" />
      <NavigationNotice />
      <ErrorText>{error}</ErrorText>
      {me.role === 'admin' && settings && !settings.responsibleCoordinator && (
        <p className="max-w-prose self-start border border-ink bg-paper px-4 py-3 leading-relaxed normal-case">
          Der er ikke valgt en ansvarlig koordinator, så administratorerne har opgaverne, og der kan ikke sendes til
          agenter.{' '}
          <Link to="/indstillinger" className={textLink}>
            Vælg en under Indstillinger →
          </Link>
        </p>
      )}
      <Tabs label="Opgaver" tabs={tabs} value={tab} onChange={(id) => setParams(id === 'alle' ? { vis: 'alle' } : {})} />
      {tasks === null && !error && <p className="text-muted normal-case">Henter opgaver …</p>}
      {shown?.length === 0 && (
        <EmptyState>{tab === 'alle' ? 'Der er ingen åbne opgaver.' : 'Du har ingen åbne opgaver.'}</EmptyState>
      )}
      {shown?.length > 0 && (
        <TaskTable label={tab === 'alle' ? 'Alle åbne opgaver' : 'Mine opgaver'} tasks={shown} />
      )}
      <ApprovedByMe me={me} />
    </>
  );
}
