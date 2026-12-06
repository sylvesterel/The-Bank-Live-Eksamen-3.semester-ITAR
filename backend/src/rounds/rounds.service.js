import { ROUND_OPEN_HOUR, TIME_ZONE } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as missingShows from '../repositories/missingShows.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import * as staffing from '../repositories/staffing.js';
import { artistsBlocker, evaluate, STEPS, stepRef } from './conditions.js';

// Which open corrections the rounds show, so each stands in one place (FR-020, analyse C3): the
// coordinator's while the active round is at steps 2-3, and the agents' in the follow-up rounds
export function correctionsShown({ active, followUp }) {
  const activeStep = active?.steps.find((s) => s.status === 'active').key;
  return { coordinator: ['review', 'corrections'].includes(activeStep), roundIds: followUp.map((r) => r.id) };
}

// Nothing may wait without someone answering for it (constitution I, analyse M8)
export const ADMINS = { kind: 'role', role: 'admin', name: 'Administratorer' };

const conflict = (message, blockers) => new HttpError(409, 'conflict', message, blockers);
const notOpen = () => new HttpError(404, 'not_found', 'Runden findes ikke eller er lukket');

// There is no scheduler, so Monday's round opens when it is first needed (research.md §12)
export const openWeekly = (client, now) => rounds.openWeekly(client, now, TIME_ZONE, ROUND_OPEN_HOUR);

export async function assigneeOf(client) {
  const { responsibleCoordinator: c } = await settings.get(client);
  return c ? { kind: 'user', id: c.id, name: c.name } : ADMINS;
}

// A closed round shows only what was sent in it, so its history never takes in later changes
export async function view(client, round, now, assignee) {
  if (!round) return null;
  return evaluate({
    round,
    artists: await rounds.artists(client, round.id, round.outcome !== null || round.approvals.send.at !== null),
    agentCorrections: await rounds.openAgentCorrections(client, round.id),
    assignee,
    hasCoordinator: assignee.kind === 'user',
    now,
  });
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

// The history's row per round; the full view is one round at a time (byId)
export async function list(client = getPool()) {
  return (await rounds.list(client)).map((r) => ({
    id: r.id,
    weekStart: r.weekStart,
    openedAt: r.openedAt,
    outcome: r.outcome,
    closedAt: r.closedAt,
    activeStep: r.outcome === null ? stepRef(STEPS.find((s) => !r.approvals[s.key].at).key) : null,
    sentAt: r.approvals.send.at,
  }));
}

export async function byId(id, now, client = getPool()) {
  const round = await rounds.findById(client, id);
  if (!round) throw new HttpError(404, 'not_found', 'Runden findes ikke');
  return view(client, round, now, await assigneeOf(client));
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
  const round = await rounds.active(client, { lock: true });
  await rounds.setStep(client, round.id, 'upload', actorUserId);
  if (round.approvals.review.at) await reviewAgain(client);
  else if (await rounds.quiet(client)) await rounds.close(client, round.id, 'up_to_date', actorUserId);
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

// The condition is computed again under the import lock, so no import or approval changes it
// between the check and the step (research.md §12)
export function approveStep(roundId, key, { confirm = false }, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    const { steps, artists } = await view(client, round, now, await assigneeOf(client));
    const step = steps.find((s) => s.key === key);
    if (step.status === 'done') throw conflict('Trinnet er allerede godkendt', []);
    if (!step.canApprove) throw conflict('Trinnet kan ikke godkendes endnu', step.blockers);
    if (step.confirm.length && !confirm) {
      throw conflict('Bekræft, at rettelser, der ikke er rettet i SystemOne, fortsætter i opgaven "Ret i SystemOne"', step.confirm);
    }
    // Step 5 sends on every checked artist the coordinator has not already sent on one by one
    if (key === 'checkups') await release(client, roundId, artists.filter((a) => a.state === 'checked').map((a) => a.artistId), actorUserId);
    if (key === 'agentCorrections') await rounds.close(client, roundId, 'done', actorUserId);
    else await rounds.setStep(client, roundId, key, actorUserId);
    await securityEvents.record(client, 'round_step_approved', { actorUserId });
  });
}

// Sending an artist on hands the round's shows to production (003 FR-002, BPMN "Send showdata"). One
// place for both ways of sending on, so neither forgets the hand-over.
async function release(client, roundId, artistIds, actorUserId) {
  await rounds.release(client, roundId, artistIds, actorUserId);
  await staffing.release(client, roundId, artistIds);
}

const NOT_RELEASABLE = { sent: 'mangler agentens tjek-up', released: 'er allerede sendt videre' };

// Step 5 per artist: a checked artist goes on without waiting for the other agents. Under the import
// lock like the steps, so the artist's state cannot change between the check and the release.
export function releaseArtist(roundId, artistId, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    const { artists } = await view(client, round, now, await assigneeOf(client));
    const artist = artists.find((a) => a.artistId === artistId);
    if (artist?.state !== 'checked') {
      const reason = NOT_RELEASABLE[artist?.state];
      throw conflict('Artisten kan ikke sendes videre', reason ? artistsBlocker([artist], reason) : ['Artisten er ikke sendt til agenten i runden']);
    }
    await release(client, roundId, [artistId], actorUserId);
    await securityEvents.record(client, 'round_artist_released', { actorUserId });
  });
}

// Pending changes are left as they are, so they come up in the next round (FR-033)
export function skip(roundId, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    if (round.approvals.send.at) throw conflict('Runden er sendt til agenterne og kan ikke springes over', []);
    await rounds.close(client, roundId, 'skipped', actorUserId);
    await securityEvents.record(client, 'round_skipped', { actorUserId });
  });
}
