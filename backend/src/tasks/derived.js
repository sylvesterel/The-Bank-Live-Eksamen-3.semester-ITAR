import { CHECKUP_WORKDAYS, CORRECTIONS_WORKDAYS, DECLINES_WORKDAYS, dueAfter, localToday, STAFFING_WORKDAYS } from '../config/tasks.js';
import { openSummary } from '../repositories/corrections.js';
import { openSummary as openMissingShows } from '../repositories/missingShows.js';
import * as showChanges from '../repositories/showChanges.js';
import * as staffingRepo from '../repositories/staffing.js';
import { stepRef } from '../rounds/conditions.js';

// Tasks are derived from the data on every read, so they can never drift from it (research.md §7).
// Who answers for a task is decided in tasks.service.

// Marks a task whose work is one approval, since the system does the rest
const mark = (automatic) => automatic && { automatic: true };

// One task per open round, at its active step; the round's view holds everything else
export function round(view) {
  const i = view.steps.findIndex((s) => s.status === 'active');
  const step = view.steps[i];
  return {
    type: 'round',
    ...mark(view.automatic),
    round: { id: view.id, activeStep: stepRef(view.steps, i), followUp: view.steps.find((s) => s.key === 'send').status === 'done' },
    dueAt: new Date(step.dueAt),
    overdueCheckups: view.artists
      .filter((a) => a.checkupOverdue)
      .map((a) => ({ artistId: a.artistId, artistName: a.name, dueAt: a.checkupDueAt })),
    counts: {},
  };
}

// Only corrections no round's active step shows, so each stands in one place (FR-020, analyse C3)
export async function corrections(client, shown, automatic) {
  const { corrections: count, oldestCreatedAt } = await openSummary(client, shown);
  if (!count) return [];
  return [{ type: 'corrections', ...mark(automatic), dueAt: dueAfter(oldestCreatedAt, CORRECTIONS_WORKDAYS), counts: { corrections: count } }];
}

// Making the show in SystemOne is the same work as a correction there, so it has the same deadline
export async function missingShows(client) {
  const { count, oldestCreatedAt } = await openMissingShows(client);
  if (!count) return [];
  return [{ type: 'missingShows', dueAt: dueAfter(oldestCreatedAt, CORRECTIONS_WORKDAYS), counts: { missingShows: count } }];
}

// agent is null without an active agent; the coordinator then answers for choosing one, and nobody
// is mailed until then (FR-025, constitution I). A check-up taken over is the taker's (005 FR-007).
export async function checkups(client) {
  return (await showChanges.openCheckups(client)).map(({ id, name, oldestSentAt, changes, agent, takenBy }) => ({
    type: 'checkup',
    artist: { id, name },
    missingAgent: !agent && !takenBy,
    agent: takenBy ?? agent,
    dueAt: dueAfter(oldestSentAt, CHECKUP_WORKDAYS),
    counts: { changes },
  }));
}

// 003 FR-015: shows to approve or send, per artist. production is null without an active production
// manager; the coordinator then answers for choosing one, like an artist without an agent.
export async function staffing(client, now) {
  return (await staffingRepo.openStaffing(client, localToday(now))).map(({ id, name, oldestAt, shows, production }) => ({
    type: 'staffing',
    artist: { id, name },
    missingProduction: !production,
    production,
    dueAt: dueAfter(oldestAt, STAFFING_WORKDAYS),
    counts: { shows },
  }));
}

// 003 FR-019: the notification of declines not yet seen, one per artist
export async function declines(client) {
  return (await staffingRepo.openDeclines(client)).map(({ id, name, oldestAt, declines: count, production }) => ({
    type: 'declines',
    artist: { id, name },
    production,
    dueAt: dueAfter(oldestAt, DECLINES_WORKDAYS),
    counts: { declines: count },
  }));
}
