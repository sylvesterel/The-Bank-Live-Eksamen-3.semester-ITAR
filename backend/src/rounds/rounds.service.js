import { ROUND_OPEN_HOUR, TIME_ZONE } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as missingShows from '../repositories/missingShows.js';
import * as roundCarryOver from '../repositories/roundCarryOver.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import { evaluate, STEPS, stepRef } from './conditions.js';
import { history } from './history.js';

// Which open corrections the rounds show, so each stands in one place (FR-020, analyse C3): the
// coordinator's while the active round is at steps 2-3, and the agents' in the follow-up rounds
export function correctionsShown({ active, followUp }) {
  const activeStep = active?.steps.find((s) => s.status === 'active').key;
  return { coordinator: ['review', 'corrections'].includes(activeStep), roundIds: followUp.map((r) => r.id) };
}

// Nothing may wait without someone answering for it (constitution I, analyse M8)
export const ADMINS = { kind: 'role', role: 'admin', name: 'Administratorer' };

export const conflict = (message, blockers) => new HttpError(409, 'conflict', message, blockers);
export const notOpen = () => new HttpError(404, 'not_found', 'Runden findes ikke eller er lukket');

// FR-003: every closing keeps the round's artists and agent corrections as they were, so its history stays the same
// when what is left moves on. Read as the open round showed them, before anything moves.
export async function closeRound(client, round, outcome, actorUserId, note = null) {
  const summary = {
    artists: await rounds.artists(client, round.id, round.approvals.send.at !== null),
    agentCorrections: await rounds.openAgentCorrections(client, round.id),
  };
  await rounds.close(client, round.id, outcome, actorUserId, note, summary);
}

// 003 FR-023, 004 FR-002: a sent round from an earlier week, still open, closes as unresolved; what it and a skipped
// round left goes on in the active round. The caller holds the import lock, so no send or approval moves the rows meanwhile.
export async function carryOver(client) {
  const active = await rounds.active(client, { lock: true });
  if (!active) return;
  for (const id of await roundCarryOver.unfinished(client, active)) {
    const round = await rounds.findById(client, id);
    if (!round.outcome) {
      await closeRound(client, round, 'unresolved', null);
      await securityEvents.record(client, 'round_unresolved');
    }
    await roundCarryOver.carryOver(client, id, active.id);
  }
}

// There is no scheduler, so Monday's round opens when it is first needed (research.md §12). Last week's
// round is gathered up on the same read; a cheap check first, so most reads take no lock.
export async function openWeekly(client, now) {
  await rounds.openWeekly(client, now, TIME_ZONE, ROUND_OPEN_HOUR);
  const active = await rounds.active(client);
  if (active && (await roundCarryOver.unfinished(client, active)).length) {
    await withTransaction(async (tx) => {
      await imports.lock(tx);
      await carryOver(tx);
    });
  }
}

export async function assigneeOf(client) {
  const { responsibleCoordinator: c } = await settings.get(client);
  return c ? { kind: 'user', id: c.id, name: c.name } : ADMINS;
}

const date = (value) => (value ? new Date(value) : null);

// A closed round shows what it had at closing (FR-003); JSON gives its times back as text, and evaluate counts
// deadlines from dates. One closed before the summary shows only what was sent in it, so it never takes in later changes.
async function contents(client, round) {
  if (round.summary) {
    const { artists, agentCorrections } = round.summary;
    return {
      artists: artists.map((a) => ({ ...a, oldestSentAt: date(a.oldestSentAt), releasedAt: date(a.releasedAt), productionAt: date(a.productionAt) })),
      agentCorrections: { ...agentCorrections, oldestCreatedAt: date(agentCorrections.oldestCreatedAt) },
    };
  }
  return {
    artists: await rounds.artists(client, round.id, round.outcome !== null || round.approvals.send.at !== null),
    agentCorrections: await rounds.openAgentCorrections(client, round.id),
  };
}

// A closed round is judged at its closing, so what was overdue then stays overdue and nothing more becomes it
const evaluateAt = (round, { artists, agentCorrections }, now, assignee) =>
  evaluate({ round, artists, agentCorrections, assignee, hasCoordinator: assignee.kind === 'user', now: round.closedAt ?? now });

export async function view(client, round, now, assignee) {
  return round && evaluateAt(round, await contents(client, round), now, assignee);
}

// client is a parameter, so the tasks can read the rounds in the same connection
export async function current(now, client = getPool()) {
  await openWeekly(client, now);
  const assignee = await assigneeOf(client);
  const show = (round) => view(client, round, now, assignee);
  const followUp = [];
  for (const round of await rounds.followUp(client)) followUp.push(await show(round));
  return { active: await show(await rounds.active(client)), followUp, latest: await show(await rounds.latest(client)) };
}

// The history's row per round, a page at a time (FR-005); the full view is one round at a time (byId)
export async function list(paging, client = getPool()) {
  const { items, total } = await rounds.list(client, paging);
  return {
    items: items.map((r) => ({
      id: r.id,
      weekStart: r.weekStart,
      openedAt: r.openedAt,
      outcome: r.outcome,
      closedAt: r.closedAt,
      note: r.note,
      activeStep: r.outcome === null ? stepRef(STEPS.find((s) => !r.approvals[s.key].at).key) : null,
      sentAt: r.approvals.send.at,
    })),
    total,
  };
}

export async function byId(id, now, client = getPool()) {
  const round = await rounds.findById(client, id);
  if (!round) throw new HttpError(404, 'not_found', 'Runden findes ikke');
  const data = await contents(client, round);
  const shown = evaluateAt(round, data, now, await assigneeOf(client));
  return { ...shown, note: round.note, history: await history(client, round, data, shown, now) };
}

// Once the active round has its extract, a new one would move changes under the coordinator's review
const isLocked = (round) => Boolean(round?.approvals.upload.at);
const LOCKED = 'Ugens runde er i gang, og udtrækket er uploadet. Start runden forfra for at uploade et nyt.';
const NO_MISSING = 'Der er intet åbent manglende show, så ugens runde kan ikke opdateres. Start runden forfra for at uploade et nyt udtræk.';

// What the import page offers before the upload; apply decides again under the import lock
export async function importState(client) {
  const { count } = await missingShows.openSummary(client);
  return { locked: isLocked(await rounds.active(client)), missingShows: count };
}

// Under the import lock, before the import writes. restart reviews the round again from step 2, since
// the new extract may change what was approved; what was sent goes on in its own round. update is for a
// show reported missing: it keeps what is reviewed, and afterImport sends the round back if need be.
export async function beforeImport(client, mode, actorUserId) {
  const round = await rounds.active(client, { lock: true });
  if (!isLocked(round)) return;
  if (mode === 'update') {
    if (!(await missingShows.openSummary(client)).count) throw conflict(NO_MISSING, []);
    return;
  }
  if (mode !== 'restart') throw conflict(LOCKED, []);
  await rounds.clearSteps(client, round.id, ['upload', 'review', 'corrections']);
  await showChanges.clearUnsentApprovals(client);
  await securityEvents.record(client, 'round_restarted', { actorUserId });
}

// A reviewed round that gets changes to review (an update, or a show back in the round) goes back to step 2
export async function reviewAgain(client) {
  const round = await rounds.active(client, { lock: true });
  if (!round?.approvals.review.at) return;
  const artists = await rounds.artists(client, round.id, false);
  if (artists.some((a) => a.pending > 0)) await rounds.clearSteps(client, round.id, ['review', 'corrections']);
}

// FR-031, analyse C1: an import opens a round when none is active and approves step 1. With nothing
// for the coordinator, the round is up to date, unless it is reviewed. Changes only on shows taken out of
// the round leave it quiet too.
export async function afterImport(client, { actorUserId, now }) {
  await rounds.openNow(client, now, TIME_ZONE, actorUserId);
  await carryOver(client);
  const round = await rounds.active(client, { lock: true });
  await rounds.setStep(client, round.id, 'upload', actorUserId);
  if (round.approvals.review.at) await reviewAgain(client);
  else if (await rounds.quiet(client, round.id)) await closeRound(client, round, 'up_to_date', actorUserId);
}

// "Send til agenter" approves step 4 (FR-024), also when no artist is ready (analyse L2). The caller
// sends in the same transaction, under the import lock.
export async function approveSend(client, actorUserId, now) {
  const round = await rounds.active(client, { lock: true });
  if (!round) throw conflict('Der er ingen aktiv runde', ['Der er ingen aktiv runde at sende']);
  const assignee = await assigneeOf(client);
  const step = (await view(client, round, now, assignee)).steps.find((s) => s.key === 'send');
  if (!step.canApprove) throw conflict('Runden kan ikke sendes endnu', step.blockers);
  await rounds.setStep(client, round.id, 'send', actorUserId);
  await securityEvents.record(client, 'round_step_approved', { actorUserId });
  return { roundId: round.id };
}
