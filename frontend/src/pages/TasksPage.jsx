import { Link } from 'react-router';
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

function details(task) {
  return [
    task.counts.changes != null && plural(task.counts.changes, 'ændring', 'ændringer'),
    task.counts.corrections != null && plural(task.counts.corrections, 'rettelse', 'rettelser'),
    task.missingAgent && 'Artisten har ingen agent',
  ]
    .filter(Boolean)
    .join(' · ');
}

function TaskTable({ label, tasks }) {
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
  const { list: tasks, error } = useList('/api/tasks');
  const mine = tasks?.filter((t) => t.mine) ?? [];

  return (
    <>
      <PageHead title="Opgaver" num="/05" />
      <ErrorText>{error}</ErrorText>
      {tasks === null && !error && <p className="text-muted">Henter opgaver …</p>}

      {tasks && (
        <>
          <Section title="Mine opgaver">
            {mine.length === 0 && <EmptyState>Du har ingen åbne opgaver.</EmptyState>}
            {mine.length > 0 && <TaskTable label="Mine opgaver" tasks={mine} />}
          </Section>
          <Section title="Alle åbne opgaver">
            {tasks.length === 0 && <EmptyState>Der er ingen åbne opgaver.</EmptyState>}
            {tasks.length > 0 && <TaskTable label="Alle åbne opgaver" tasks={tasks} />}
          </Section>
        </>
      )}
    </>
  );
}
