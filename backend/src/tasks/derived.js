import { addWorkdays, CHECKUP_WORKDAYS, CORRECTIONS_WORKDAYS, REVIEW_WORKDAYS } from '../config/tasks.js';
import { openSummary } from '../repositories/corrections.js';
import * as showChanges from '../repositories/showChanges.js';
import { findOpen } from './mondayTask.js';

// Tasks are derived from the data on every read, so they can never drift from it (research.md §7).
// Who answers for a task is decided in tasks.service.

export async function review(client) {
  const { changes, oldestImportAt } = await showChanges.awaitingCoordinator(client);
  if (!changes) return [];
  return [{ type: 'review', dueAt: addWorkdays(oldestImportAt, REVIEW_WORKDAYS), counts: { changes } }];
}

// One task for every open correction, agent ones included (FR-020)
export async function corrections(client) {
  const { corrections: count, oldestCreatedAt } = await openSummary(client);
  if (!count) return [];
  return [{ type: 'corrections', dueAt: addWorkdays(oldestCreatedAt, CORRECTIONS_WORKDAYS), counts: { corrections: count } }];
}

// agent is null without an active agent; the coordinator then answers for it (FR-025)
export async function checkups(client) {
  return (await showChanges.openCheckups(client)).map(({ id, name, oldestSentAt, changes, agent }) => ({
    type: 'checkup',
    artist: { id, name },
    missingAgent: !agent,
    agent,
    dueAt: addWorkdays(oldestSentAt, CHECKUP_WORKDAYS),
    counts: { changes },
  }));
}

// The round's steps follow the other tasks: review and corrections are done once their task is gone
export async function monday(client, { review, corrections, checkups }, now) {
  const open = await findOpen(client);
  if (!open) return [];
  const reviewed = open.uploaded && !review.length;
  const overdue = checkups.filter((t) => now > t.dueAt);
  return [{
    type: 'monday',
    dueAt: open.dueAt,
    // Sending closes the task, so an open one has not reached that step
    steps: { upload: open.uploaded, review: reviewed, corrections: reviewed && !corrections.length, send: false },
    overdueCheckups: overdue.map((t) => ({ artistId: t.artist.id, artistName: t.artist.name, dueAt: t.dueAt.toISOString() })),
    counts: {},
  }];
}
