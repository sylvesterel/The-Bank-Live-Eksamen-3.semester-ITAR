import { withTransaction } from '../db/pool.js';
import * as imports from '../repositories/imports.js';
import * as roundCarryOver from '../repositories/roundCarryOver.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as staffing from '../repositories/staffing.js';
import { artistsBlocker } from './conditions.js';
import { assigneeOf, carryOver, closeRound, conflict, notOpen, requireManual, view } from './rounds.service.js';

// What people do to an open round: approve a step, send one artist on or to production, or skip it. Each runs
// under the import lock and computes the round again, so nothing changes between the check and the write
// (research.md §12). In an automatic round only skipping is left; the rest is in automatic.service.js.

export function approveStep(roundId, key, { confirm = false }, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    await requireManual(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    const { steps, artists } = await view(client, round, now, await assigneeOf(client));
    const step = steps.find((s) => s.key === key);
    if (step.status === 'done') throw conflict('Trinnet er allerede godkendt', []);
    if (!step.canApprove) throw conflict('Trinnet kan ikke godkendes endnu', step.blockers);
    if (step.confirm.length && !confirm) {
      throw conflict('Bekræft, at rettelser, der ikke er rettet i SystemOne, fortsætter i opgaven "Ret i SystemOne"', step.confirm);
    }
    // Steps 5 and 7 send on every checked artist the coordinator has not already sent on one by one; step 7
    // also hands every artist sent on to production and closes the round (003 FR-021)
    const checked = artists.filter((a) => a.state === 'checked').map((a) => a.artistId);
    if (key === 'checkups' || key === 'production') await rounds.release(client, roundId, checked, actorUserId);
    if (key === 'production') {
      const sentOn = artists.filter((a) => ['corrections', 'ready'].includes(a.state)).map((a) => a.artistId);
      await toProduction(client, roundId, [...checked, ...sentOn], actorUserId);
      await closeRound(client, round, 'done', actorUserId);
    } else await rounds.setStep(client, roundId, key, actorUserId);
    await securityEvents.record(client, 'round_step_approved', { actorUserId });
  });
}

// Sending an artist to production hands the round's shows to its production manager (003 FR-002, BPMN "Send
// showdata"). One place for the single artist, step 7 and the automatic round, so none forgets the hand-over.
export async function toProduction(client, roundId, artistIds, actorUserId) {
  const handed = await rounds.toProduction(client, roundId, artistIds, actorUserId);
  await staffing.release(client, roundId, handed);
}

const SENT_ON = 'er allerede sendt videre';
const NOT_RELEASABLE = { sent: 'mangler agentens tjek-up', corrections: SENT_ON, ready: SENT_ON, production: SENT_ON };

// Step 5 per artist: a checked artist goes on without waiting for the other agents. Under the import
// lock like the steps, so the artist's state cannot change between the check and the release.
export function releaseArtist(roundId, artistId, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    await requireManual(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    const { artists } = await view(client, round, now, await assigneeOf(client));
    const artist = artists.find((a) => a.artistId === artistId);
    if (artist?.state !== 'checked') {
      const reason = NOT_RELEASABLE[artist?.state];
      throw conflict('Artisten kan ikke sendes videre', reason ? artistsBlocker([artist], reason) : ['Artisten er ikke sendt til agenten i runden']);
    }
    await rounds.release(client, roundId, [artistId], actorUserId);
    await securityEvents.record(client, 'round_artist_released', { actorUserId });
  });
}

const NOT_TO_PRODUCTION = { sent: 'mangler agentens tjek-up', checked: 'skal sendes videre først', production: 'er allerede sendt til produktion' };

// 003 FR-021: one artist to production without waiting for the others. Open agent corrections stand on the
// shows already and go on in "Ret i SystemOne", so they hold nothing back once confirmed (constitution I).
export function sendToProduction(roundId, artistId, { confirm = false }, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    await requireManual(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    const { artists } = await view(client, round, now, await assigneeOf(client));
    const artist = artists.find((a) => a.artistId === artistId);
    if (!['corrections', 'ready'].includes(artist?.state)) {
      const reason = NOT_TO_PRODUCTION[artist?.state];
      throw conflict('Artisten kan ikke sendes til produktion', reason ? artistsBlocker([artist], reason) : ['Artisten er ikke i runden']);
    }
    if (artist.state === 'corrections' && !confirm) {
      throw conflict('Bekræft, at agentrettelser, der ikke er rettet i SystemOne, fortsætter i opgaven "Ret i SystemOne"',
        artistsBlocker([artist], 'har agentrettelser, der ikke er rettet i SystemOne'));
    }
    await toProduction(client, roundId, [artistId], actorUserId);
    await securityEvents.record(client, 'round_artist_to_production', { actorUserId });
  });
}

// 004 FR-001, FR-002: at any step. Pending changes are left as they are, so they come up in the next round; what the
// agent has not checked is approved and unsent at once, so no agent works on a skipped round. The rest moves into the
// active round now, or when the next one opens.
export function skip(roundId, { reason }, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    await closeRound(client, round, 'skipped', actorUserId, reason?.trim() || null);
    await roundCarryOver.resetUnchecked(client, roundId);
    await carryOver(client);
    await securityEvents.record(client, 'round_skipped', { actorUserId });
  });
}
