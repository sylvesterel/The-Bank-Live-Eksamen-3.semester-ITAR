import { Link } from 'react-router';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import PageHead from '../components/PageHead.jsx';
import RoundPipeline, { outcomeText, weekText } from '../components/RoundPipeline.jsx';
import useList from '../useList.js';
import { Due, taskKey, taskLink } from './TasksPage.jsx';

// Mockuppens blok: titel til venstre, indhold til højre.
function Block({ title, children }) {
  return (
    <section className="grid border border-ink bg-paper lg:grid-cols-[200px_1fr]">
      <h2 className="border-b border-soft p-7 font-display text-2xl leading-tight font-semibold tracking-display normal-case lg:border-r lg:border-b-0">
        {title}
      </h2>
      <div className="flex min-w-0 flex-col gap-5 p-7">{children}</div>
    </section>
  );
}

const muted = 'max-w-prose leading-relaxed text-muted normal-case';

// Det eneste sted på siden med alert, og kun ved en overskredet frist; de andre opgaver venter bare.
function NeedsYou({ tasks }) {
  if (tasks.length === 0) return <p className={muted}>Du har ingen åbne opgaver.</p>;
  return (
    <ul className="flex flex-col">
      {tasks.map((task) => {
        const { title, to } = taskLink(task);
        return (
          <li key={taskKey(task)} className="flex flex-wrap items-center gap-3 border-b border-soft py-2">
            <span aria-hidden="true" className={`size-2.5 ${task.overdue ? 'bg-alert' : 'bg-ink'}`} />
            <span className="font-medium normal-case">{title}</span>
            <span className="text-muted">
              <Due task={task} />
            </span>
            <Button as={Link} to={to} variant="ghost" size="sm" className="ml-auto">
              Fortsæt <span aria-hidden="true">→</span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function RoundSummary({ round, label }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-label text-muted">
        {label} · {weekText(round)}
        {round.assignee && ` · ansvarlig: ${round.assignee.name}`}
      </span>
      <RoundPipeline round={round} stepHref={(key) => `/runde?runde=${round.id}&trin=${key}`} />
      {round.next && <p className="max-w-prose leading-relaxed normal-case">Næste skridt: {round.next}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const { list: data, error } = useList('/api/rounds/current');
  const { list: tasks, error: taskError } = useList('/api/tasks');
  const rounds = data ? [data.active, ...data.followUp].filter(Boolean) : [];

  return (
    <>
      <PageHead title="Overblik" />
      <ErrorText>{error || taskError}</ErrorText>

      <Block title="Kræver dig">
        {tasks === null && !taskError && <p className="text-muted normal-case">Henter opgaver …</p>}
        {tasks && <NeedsYou tasks={tasks.filter((t) => t.mine)} />}
      </Block>

      <Block title="Ugens runde">
        {data === null && !error && <p className="text-muted normal-case">Henter runden …</p>}
        {rounds.map((round) => (
          <RoundSummary key={round.id} round={round} label={round === data.active ? 'Aktiv' : 'Opfølgning'} />
        ))}
        {data && rounds.length === 0 && (
          <>
            <p className={muted}>
              {data.latest ? outcomeText(data.latest) : 'Der har ikke været en runde endnu.'} En ny runde åbner mandag kl. 07,
              eller når nogen importerer et udtræk.
            </p>
            {data.latest && <RoundPipeline round={data.latest} />}
            {data.latest && (
              <Link to="/runde/historik" className="self-start text-label text-muted hover:text-ink">
                Historik <span aria-hidden="true">→</span>
              </Link>
            )}
          </>
        )}
      </Block>
    </>
  );
}
