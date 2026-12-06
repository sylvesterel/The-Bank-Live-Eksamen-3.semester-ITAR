import { CHECKUP_WORKDAYS, CORRECTIONS_WORKDAYS, dueAfter } from '../config/tasks.js';
import { openSummary } from '../repositories/corrections.js';
import { openSummary as openMissingShows } from '../repositories/missingShows.js';
import * as showChanges from '../repositories/showChanges.js';
import { stepRef } from '../rounds/conditions.js';

// Tasks are derived from the data on every read, so they can never drift from it (research.md §7).
// Who answers for a task is decided in tasks.service.

// One task per open round, at its active step; the round's view holds everything else
export function round(view) {
  const step = view.steps.find((s) => s.status === 'active');
  return {
    type: 'round',
    round: { id: view.id, activeStep: stepRef(step.key), followUp: view.steps.find((s) => s.key === 'send').status === 'done' },
    dueAt: new Date(step.dueAt),
    overdueCheckups: view.artists
      .filter((a) => a.checkupOverdue)
      .map((a) => ({ artistId: a.artistId, artistName: a.name, dueAt: a.checkupDueAt })),
    counts: {},
  };
}

// Only corrections no round's active step shows, so each stands in one place (FR-020, analyse C3)
export async function corrections(client, shown) {
  const { corrections: count, oldestCreatedAt } = await openSummary(client, shown);
  if (!count) return [];
  return [{ type: 'corrections', dueAt: dueAfter(oldestCreatedAt, CORRECTIONS_WORKDAYS), counts: { corrections: count } }];
}

// Making the show in SystemOne is the same work as a correction there, so it has the same deadline
export async function missingShows(client) {
  const { count, oldestCreatedAt } = await openMissingShows(client);
  if (!count) return [];
  return [{ type: 'missingShows', dueAt: dueAfter(oldestCreatedAt, CORRECTIONS_WORKDAYS), counts: { missingShows: count } }];
}

// agent is null without an active agent; the coordinator then answers for choosing one, and nobody
// is mailed until then (FR-025, constitution I)
export async function checkups(client) {
  return (await showChanges.openCheckups(client)).map(({ id, name, oldestSentAt, changes, agent }) => ({
    type: 'checkup',
    artist: { id, name },
    missingAgent: !agent,
    agent,
    dueAt: dueAfter(oldestSentAt, CHECKUP_WORKDAYS),
    counts: { changes },
  }));
}
