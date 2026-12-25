import { Link, useOutletContext } from 'react-router';
import Button from '../components/Button.jsx';
import ErrorText from '../components/ErrorText.jsx';
import { NavigationNotice } from '../components/Notice.jsx';
import PageHead from '../components/PageHead.jsx';
import AutomationStatus from '../components/round/AutomationStatus.jsx';
import RoundPipeline, { outcomeText, weekText } from '../components/RoundPipeline.jsx';
import StaffingNumbers, { mineOf } from '../components/StaffingNumbers.jsx';
import { textLink } from '../components/Button.jsx';
import { plural } from '../format.js';
import useList from '../useList.js';
import { roundName, useAutomatic } from '../useMode.js';
import { Due, groupTasks, taskLink } from './TasksPage.jsx';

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

// Én linje per slags opgave, så mange artister med samme slags ikke fylder hver sin linje. Én opgave fører direkte
// til opgaven; flere fører til Opgaver, hvor de står under hinanden. Fristen er den tidligste i slagen, så en
// overskredet frist altid ses.
function TaskGroup({ group, tasks }) {
  const single = tasks.length === 1;
  const { title, to, state } = taskLink(tasks[0], ['/', 'Overblik']);
  const first = tasks.reduce((a, b) => (b.dueAt < a.dueAt ? b : a));
  const names = tasks.map((t) => t.artist?.name).filter(Boolean).join(', ');
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-soft py-2">
      <span className="font-medium normal-case">{single ? title : group}</span>
      {/* Står også tom, så fristerne og knapperne står på linje i højre side */}
      <span className="min-w-0 flex-1 truncate text-muted normal-case" title={names || undefined}>
        {!single && names}
      </span>
      <span className={first.overdue ? '' : 'text-muted'}>
        <Due task={first} />
      </span>
      <Button as={Link} to={single ? to : '/opgaver'} state={single ? state : undefined} variant="ghost" size="sm" className="w-36">
        {single ? 'Fortsæt' : `Se alle ${tasks.length}`} <span aria-hidden="true">→</span>
      </Button>
    </li>
  );
}

function NeedsYou({ tasks }) {
  if (tasks.length === 0) return <p className={muted}>Du har ingen åbne opgaver.</p>;
  return (
    <ul className="flex flex-col">
      {groupTasks(tasks).map(([group, rows]) => (
        <TaskGroup key={group} group={group} tasks={rows} />
      ))}
    </ul>
  );
}

// FR-022: efter afsendelse til agenterne står det her, hvad der kan gøres nu, uden at åbne runden. Kun det, der venter på
// koordinatoren, er et link til trinnet; det, der venter på andre eller er færdigt, er dæmpet status.
function Progress({ round }) {
  if (round.steps.find((s) => s.key === 'send').status !== 'done' || round.artists.length === 0) return null;
  const count = (...states) => round.artists.filter((a) => states.includes(a.state)).length;
  const artists = (n) => plural(n, 'artist', 'artister');
  const waiting = count('sent');
  // I en automatisk runde venter en tjekket artist kun på, at en administrator godkender agentens rettelser
  const checkedLines = round.automatic
    ? [count('checked', 'corrections') > 0 && [`${artists(count('checked', 'corrections'))} afventer administratoren`, 'agentCorrections']]
    : [
        count('checked') > 0 && [`${artists(count('checked'))} klar til at sende videre`, 'checkups'],
        count('corrections') > 0 && [`${artists(count('corrections'))} med agentrettelser til SystemOne`, 'agentCorrections'],
        count('ready') > 0 && [`${artists(count('ready'))} klar til produktion`, 'production'],
      ];
  const lines = [
    [waiting === 0 ? 'Alle agenter er færdige' : `${artists(waiting)} afventer agenten`],
    ...checkedLines,
    count('production') > 0 && [`${artists(count('production'))} sendt til produktion`],
  ].filter(Boolean);
  return (
    <ul className="flex flex-col gap-1 normal-case">
      {lines.map(([text, step]) => (
        <li key={text}>
          {step ? (
            <Link to={`/runde?runde=${round.id}&trin=${step}`} className={textLink}>
              {text} <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <span className="text-muted">{text}</span>
          )}
        </li>
      ))}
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
      <Progress round={round} />
    </div>
  );
}

export default function OverviewPage() {
  const poll = useAutomatic() === true;
  const { list: data, error } = useList('/api/rounds/current', { poll });
  const { list: tasks, error: taskError } = useList('/api/tasks', { poll });
  const { list: staffing, error: staffingError } = useList('/api/staffing');
  const automation = data?.automation;
  const rounds = data ? [data.active, ...data.followUp].filter(Boolean) : [];
  // Kun for den, der er produktionsansvarlig for en artist med kommende shows (004 FR-007)
  const mine = mineOf(staffing ?? [], useOutletContext());

  return (
    <>
      <PageHead title="Overblik" />
      <NavigationNotice />
      <ErrorText>{error || taskError || staffingError}</ErrorText>

      <Block title="Kræver dig">
        {tasks === null && !taskError && <p className="text-muted normal-case">Henter opgaver …</p>}
        {tasks && <NeedsYou tasks={tasks.filter((t) => t.mine)} />}
      </Block>

      <Block title={roundName(automation)}>
        {automation?.problem && (
        <ErrorText>
          {/* Kan være et par sætninger, så den står som brødtekst */}
          <span className="block max-w-prose leading-relaxed normal-case">{automation.problem}</span>
        </ErrorText>
      )}
        {automation && !data.active && (
          <AutomationStatus automation={automation}>
            <Link to="/runde" className={`self-start ${textLink} normal-case`}>
              Se runden <span aria-hidden="true">→</span>
            </Link>
          </AutomationStatus>
        )}
        {data === null && !error && <p className="text-muted normal-case">Henter runden …</p>}
        {rounds.map((round) => (
          <RoundSummary key={round.id} round={round} label={round === data.active ? 'Aktiv' : 'Opfølgning'} />
        ))}
        {data && !automation && rounds.length === 0 && (
          <>
            <p className={muted}>
              {data.latest ? outcomeText(data.latest) : 'Der har ikke været en runde endnu.'} En ny runde åbner af sig selv i
              næste uge, eller når nogen importerer et udtræk.
            </p>
            {data.latest && (
              <Link to="/runde/historik" className="self-start text-label text-muted hover:text-ink">
                Historik <span aria-hidden="true">→</span>
              </Link>
            )}
          </>
        )}
      </Block>

      {mine.length > 0 && (
        <Block title="Bemanding">
          <StaffingNumbers artists={mine} />
          <Link to="/bemanding/svar" className="self-start text-label text-muted hover:text-ink">
            Shows og svar <span aria-hidden="true">→</span>
          </Link>
        </Block>
      )}
    </>
  );
}
