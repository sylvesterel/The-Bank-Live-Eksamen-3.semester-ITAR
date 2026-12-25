import * as rounds from '../repositories/rounds.js';
import { toProduction } from './roundActions.service.js';
import { assigneeOf, carryOver, closeRound, view } from './rounds.service.js';

// What an automatic round does by itself. It has no actor, so its steps have a time and no person. Every caller holds
// the import lock and is in the transaction that may have moved a round on.

// A sent round goes on as far as the agents and the administrators have come: an approved artist without open
// corrections goes to production at once, and the round closes with the last one. An artist with open corrections waits
// for an administrator, since production must never get a value SystemOne does not have.
export async function advance(client, now) {
  for (const round of await rounds.followUp(client)) {
    if (!round.automatic) continue;
    const { artists } = await view(client, round, now, await assigneeOf(client));
    const checked = artists.filter((a) => a.state !== 'sent' && a.state !== 'production');
    const idsOf = (list) => list.map((a) => a.artistId);
    await rounds.release(client, round.id, idsOf(checked), null);
    await toProduction(client, round.id, idsOf(checked.filter((a) => !a.counts.corrections)), null);

    // A rejected correction sends its artist back to the agent, so a step can also open again
    const allChecked = artists.every((a) => a.state !== 'sent');
    const allCorrected = allChecked && (await rounds.openAgentCorrections(client, round.id)).count === 0;
    const reopened = [!allChecked && 'checkups', !allCorrected && 'agentCorrections'].filter(Boolean);
    if (reopened.length) await rounds.clearSteps(client, round.id, reopened);
    if (allChecked) await rounds.setStep(client, round.id, 'checkups', null);
    if (allCorrected) {
      await rounds.setStep(client, round.id, 'agentCorrections', null);
      await closeRound(client, round, 'done', null);
    }
  }
}

// After the shows or the open rounds have changed: the active round takes what earlier ones left, and closes when
// nothing in it needs the coordinator
export async function settle(client, now) {
  await carryOver(client);
  const active = await rounds.active(client, { lock: true });
  if (active?.automatic && (await rounds.quiet(client, active.id))) await closeRound(client, active, 'up_to_date', null);
  await advance(client, now);
}

// The open rounds follow the setting. An active one already has its shows and is approved once, so what was approved of
// it step by step gives way to that.
export async function switchRounds(client, automatic) {
  await rounds.setAutomatic(client, automatic);
  const active = automatic && (await rounds.active(client, { lock: true }));
  if (!active) return;
  await rounds.clearSteps(client, active.id, ['review', 'corrections']);
  await rounds.setStep(client, active.id, 'upload', null);
}
