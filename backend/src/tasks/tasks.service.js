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
  const tasks = [
    ...(await derived.review(client)),
    ...(await derived.corrections(client)),
    ...(await derived.checkups(client)),
  ];
  return tasks.map(({ dueAt, agent, ...task }) => {
    const assignee = agent ? { kind: 'user', ...agent } : coordinator;
    return { ...task, assignee, dueAt: dueAt.toISOString(), overdue: now > dueAt, mine: isMine(assignee, user) };
  });
}
