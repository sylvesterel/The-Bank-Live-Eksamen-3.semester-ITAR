import { Link, useOutletContext } from 'react-router';
import { api } from '../api.js';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import Section from '../components/Section.jsx';
import Table from '../components/Table.jsx';
import { dueText } from '../format.js';
import useList from '../useList.js';

const linkClass = 'underline underline-offset-4 hover:bg-mint';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Mandagsopgaven har ingen egen side; den samler de andre opgaver.
const taskTypes = {
  monday: { title: () => 'Mandag: upload, godkend, ret og send' },
  review: { title: () => 'Godkend ændringer', to: () => '/opgaver/godkend' },
  corrections: { title: () => 'Ret i SystemOne', to: () => '/opgaver/ret' },
  checkup: { title: (t) => `Tjek-up: ${t.artist.name}`, to: (t) => `/opgaver/tjek-up/${t.artist.id}` },
};

// "Send til agenter" ligger på godkendelsessiden, så både godkend og send peger dertil.
const mondaySteps = [
  { key: 'upload', label: 'Upload udtræk', to: '/shows/import' },
  { key: 'review', label: 'Godkend ændringer', to: '/opgaver/godkend' },
  { key: 'corrections', label: 'Ret i SystemOne', to: '/opgaver/ret' },
  { key: 'send', label: 'Send til agenter', to: '/opgaver/godkend' },
];

function MondaySteps({ task, onSkip }) {
  return (
    <div className="mt-3 flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5 normal-case">
        {mondaySteps.map((step) => {
          const done = task.steps[step.key];
          return (
            <li key={step.key} className="flex items-center gap-2">
              <span aria-hidden="true" className={`inline-flex size-4 items-center justify-center border border-ink text-[11px] ${done ? 'bg-mint' : ''}`}>
                {done && '✓'}
              </span>
              <Link to={step.to} className={linkClass}>
                {step.label}
              </Link>
              {done && <span className="sr-only">(udført)</span>}
            </li>
          );
        })}
      </ol>
      {task.overdueCheckups.map((c) => (
        // En overskredet tjek-up kræver handling og får derfor alert-farven.
        <p key={c.artistId} className="self-start bg-alert px-1.5 py-0.5 text-ink normal-case">
          Overskredet tjek-up:{' '}
          <Link to={`/opgaver/tjek-up/${c.artistId}`} className="underline underline-offset-4">
            {c.artistName}
          </Link>{' '}
          · {dueText(c.dueAt)}
        </p>
      ))}
      <Button variant="ghost" size="sm" className="self-start" onClick={onSkip}>
        Spring over
      </Button>
    </div>
  );
}

function details(task) {
  return [
    task.counts.changes != null && plural(task.counts.changes, 'ændring', 'ændringer'),
    task.counts.corrections != null && plural(task.counts.corrections, 'rettelse', 'rettelser'),
    task.missingAgent && 'Mangler agent',
  ]
    .filter(Boolean)
    .join(' · ');
}

function TaskTable({ label, tasks, onSkip }) {
  return (
    <Table label={label} headers={['Opgave', 'Ansvarlig', 'Frist']}>
      {tasks.map((task) => {
        const type = taskTypes[task.type];
        const title = type.title(task);
        return (
          <tr key={`${task.type}-${task.artist?.id ?? ''}`}>
            <td>
              <span className="font-display text-lg font-semibold normal-case">
                {type.to ? (
                  <Link to={type.to(task)} className={linkClass}>
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </span>
              <span className="block text-muted">{details(task)}</span>
              {task.type === 'monday' && <MondaySteps task={task} onSkip={onSkip} />}
            </td>
            <td className="normal-case">{task.assignee.name}</td>
            <td className="whitespace-nowrap">
              {/* Kun en overskredet frist kræver handling og får derfor alert-farven. */}
              {task.overdue ? <span className="bg-alert px-1.5 py-0.5 text-ink">Overskredet · {dueText(task.dueAt)}</span> : dueText(task.dueAt)}
            </td>
          </tr>
        );
      })}
    </Table>
  );
}

export default function TasksPage() {
  const me = useOutletContext();
  const { list: tasks, error, run } = useList('/api/tasks');
  const { list: settings } = useList('/api/settings');
  const mine = tasks?.filter((t) => t.mine) ?? [];

  const skip = () => run(() => api('/api/tasks/monday/skip', { method: 'POST' }));

  return (
    <>
      <PageHead title="Opgaver" num="/05" />
      <ErrorText>{error}</ErrorText>
      {me.role === 'admin' && settings && !settings.responsibleCoordinator && (
        <p className="self-start border border-ink bg-paper px-4 py-3 normal-case">
          Der er ikke valgt en ansvarlig koordinator, så administratorerne har opgaverne, og der kan ikke sendes til
          agenter.{' '}
          <Link to="/indstillinger" className={linkClass}>
            Vælg en under Indstillinger
          </Link>
        </p>
      )}
      {tasks === null && !error && <p className="text-muted">Henter opgaver …</p>}

      {tasks && (
        <>
          <Section title="Mine opgaver">
            {mine.length === 0 && <EmptyState>Du har ingen åbne opgaver.</EmptyState>}
            {mine.length > 0 && <TaskTable label="Mine opgaver" tasks={mine} onSkip={skip} />}
          </Section>
          <Section title="Alle åbne opgaver">
            {tasks.length === 0 && <EmptyState>Der er ingen åbne opgaver.</EmptyState>}
            {tasks.length > 0 && <TaskTable label="Alle åbne opgaver" tasks={tasks} onSkip={skip} />}
          </Section>
        </>
      )}
    </>
  );
}
