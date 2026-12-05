import { ROUND_OPEN_HOUR, TIME_ZONE } from '../config/tasks.js';
import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import { evaluate } from './conditions.js';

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

export async function view(client, round, now, assignee) {
  if (!round) return null;
  return evaluate({
    round,
    artists: await rounds.artists(client, round.id, round.approvals.send.at !== null),
    agentCorrections: await rounds.openAgentCorrections(client, round.id),
    assignee,
    hasCoordinator: assignee.kind === 'user',
    now,
  });
}

export async function current(client, now) {
  await openWeekly(client, now);
  const assignee = await assigneeOf(client);
  const show = (round) => view(client, round, now, assignee);
  const followUp = [];
  for (const round of await rounds.followUp(client)) followUp.push(await show(round));
  return { active: await show(await rounds.active(client)), followUp, latest: await show(await rounds.latest(client)) };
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
    // Analyse H2: artists still waiting for SystemOne go to the next round, which the coordinator confirms
    const deferred = artists.filter((a) => a.state === 'hasCorrections');
    if (key === 'corrections' && deferred.length && !confirm) {
      throw conflict(
        'Bekræft, at artister med åbne rettelser venter til næste runde',
        deferred.map((a) => `${a.name} har åbne rettelser og venter til næste runde`),
      );
    }
    if (key === 'agentCorrections') await rounds.close(client, roundId, 'done', actorUserId);
    else await rounds.setStep(client, roundId, key, actorUserId);
    await securityEvents.record(client, 'round_step_approved', { actorUserId });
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
