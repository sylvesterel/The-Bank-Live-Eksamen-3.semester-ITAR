import { getPool } from '../db/pool.js';
import { assigneeOf, current } from '../rounds/rounds.service.js';
import * as derived from './derived.js';

const isMine = (assignee, user) => (assignee.kind === 'user' ? assignee.id === user.id : user.role === 'admin');

// The active round shows the coordinator's corrections in steps 2-3 (FR-020)
const SHOWS_COORDINATOR_CORRECTIONS = ['review', 'corrections'];

// now is a parameter, so tests can place the clock where they need it
export async function listTasks(user, now, client = getPool()) {
  const { active, followUp } = await current(now, client);
  const coordinator = await assigneeOf(client);
  const rounds = [active, ...followUp].filter(Boolean).map(derived.round);
  const activeStep = active?.steps.find((s) => s.status === 'active').key;
  const corrections = await derived.corrections(client, {
    coordinator: SHOWS_COORDINATOR_CORRECTIONS.includes(activeStep),
    roundIds: followUp.map((r) => r.id),
  });
  const missingShows = await derived.missingShows(client);
  const checkups = await derived.checkups(client);
  return [...rounds, ...corrections, ...missingShows, ...checkups].map(({ dueAt, agent, ...task }) => {
    const assignee = agent ? { kind: 'user', ...agent } : coordinator;
    return { ...task, assignee, dueAt: dueAt.toISOString(), overdue: now > dueAt, mine: isMine(assignee, user) };
  });
}
