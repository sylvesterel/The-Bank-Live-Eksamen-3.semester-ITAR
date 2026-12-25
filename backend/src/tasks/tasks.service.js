import { getPool } from '../db/pool.js';
import { ADMINS, assigneeOf, correctionsShown, current } from '../rounds/rounds.service.js';
import * as derived from './derived.js';

const isMine = (assignee, user) => (assignee.kind === 'user' ? assignee.id === user.id : user.role === 'admin');

// now is a parameter, so tests can place the clock where they need it
export async function listTasks(user, now, client = getPool()) {
  const rounds = await current(now, client);
  const { active, followUp } = rounds;
  const automatic = rounds.automation !== null;
  const coordinator = await assigneeOf(client);
  // Automatic, a sent round moves on by itself, and approving a correction writes to SystemOne, which is the administrators'
  const roundTasks = [active, ...(automatic ? [] : followUp)].filter(Boolean).map(derived.round);
  const corrections = (await derived.corrections(client, correctionsShown(rounds), automatic)).map((t) => (automatic ? { ...t, assignee: ADMINS } : t));
  const missingShows = await derived.missingShows(client);
  const checkups = await derived.checkups(client);
  const staffing = [...(await derived.staffing(client, now)), ...(await derived.declines(client))];
  return [...roundTasks, ...corrections, ...missingShows, ...checkups, ...staffing].map(({ dueAt, agent, production, assignee: fixed, ...task }) => {
    const person = agent ?? production;
    const assignee = fixed ?? (person ? { kind: 'user', ...person } : coordinator);
    return { ...task, assignee, dueAt: dueAt.toISOString(), overdue: now > dueAt, mine: isMine(assignee, user) };
  });
}
