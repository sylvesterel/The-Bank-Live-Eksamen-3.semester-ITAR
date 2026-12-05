import * as settings from '../repositories/settings.js';
import * as derived from './derived.js';
import { ensureMondayTask } from './mondayTask.js';

// Nothing may wait without someone answering for it (constitution I)
const ADMINS = { kind: 'role', role: 'admin', name: 'Administratorer' };

const isMine = (assignee, user) => (assignee.kind === 'user' ? assignee.id === user.id : user.role === 'admin');

// now is a parameter, so tests can place the clock where they need it
export async function listTasks(client, user, now) {
  await ensureMondayTask(client, now);
  const { responsibleCoordinator: c } = await settings.get(client);
  const coordinator = c ? { kind: 'user', id: c.id, name: c.name } : ADMINS;
  const review = await derived.review(client);
  const corrections = await derived.corrections(client);
  const checkups = await derived.checkups(client);
  const monday = await derived.monday(client, { review, corrections, checkups }, now);
  // The Monday task holds the review step, so review is not a task of its own meanwhile (FR-029)
  const tasks = [...monday, ...(monday.length ? [] : review), ...corrections, ...checkups];
  return tasks.map(({ dueAt, agent, ...task }) => {
    const assignee = agent ? { kind: 'user', ...agent } : coordinator;
    return { ...task, assignee, dueAt: dueAt.toISOString(), overdue: now > dueAt, mine: isMine(assignee, user) };
  });
}
