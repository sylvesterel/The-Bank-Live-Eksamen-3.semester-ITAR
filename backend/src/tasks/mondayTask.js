import { MONDAY_DEADLINE_DAYS, MONDAY_DEADLINE_HOUR, MONDAY_TASK_HOUR, TIME_ZONE } from '../config/tasks.js';
import { HttpError } from '../http/errors.js';
import { openSummary } from '../repositories/corrections.js';
import * as mondayTasks from '../repositories/mondayTasks.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';

// There is no scheduler, so the task appears when first needed after Monday 07 (research.md §7).
// Imports and sends call this before they close it, so a round done on a Monday never leaves that
// week's task to appear afterwards (FR-032).
export async function ensureMondayTask(client, now) {
  if (!(await settings.get(client)).responsibleCoordinator) return;
  await mondayTasks.insertForWeek(client, now, TIME_ZONE, MONDAY_TASK_HOUR);
}

export const findOpen = (client) => mondayTasks.findOpen(client, TIME_ZONE, MONDAY_DEADLINE_DAYS, MONDAY_DEADLINE_HOUR);

// Pending changes are left as they are, so they come up in the next round (FR-033)
export async function skip(client, actorUserId) {
  if (!(await mondayTasks.closeOpen(client, 'skipped', actorUserId))) {
    throw new HttpError(404, 'not_found', 'Der er ingen åben mandagsopgave');
  }
}

// After an import without changes; up to date only if nothing awaits the coordinator or agent (FR-032)
export async function closeUpToDate(client, actorUserId) {
  if ((await showChanges.anyPending(client)) || (await openSummary(client)).corrections) return;
  await mondayTasks.closeOpen(client, 'up_to_date', actorUserId);
}
