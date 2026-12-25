import { getConfig } from '../config/env.js';
import { ROUND_OPEN_HOUR, TIME_ZONE } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { roundMail } from '../mail/roundMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as imports from '../repositories/imports.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import { mailCheckups, sendIn } from '../shows/checkups.service.js';
import { sync } from '../systemone/sync.service.js';
import { advance, settle } from './advance.js';
import { conflict, notOpen } from './rounds.service.js';

// The automatic round's opening and its one approval (advance.js has what happens between the people)

const STALE = 'Der er kommet nye ændringer fra SystemOne. Se dem, og godkend igen.';

// The new round has its shows from the sync before it. Returns the mail that asks the coordinator to approve it, or
// null when there was nothing to approve and it closed itself.
async function begin(client, now) {
  const opened = await rounds.active(client, { lock: true });
  await rounds.setStep(client, opened.id, 'upload', null);
  await settle(client, now);
  if (!(await rounds.active(client))) return null;
  return {
    to: await settings.responsibleEmails(client),
    ...roundMail(await showChanges.unsentSummary(client, null, null), `${getConfig().frontendOrigin}/runde`),
  };
}

// After commit, so a failed mail never closes the round again; it is in "Opgaver" anyway
async function notify(mail) {
  if (mail?.to.length) await sendMail(mail).catch((err) => console.error('Mail om runden fejlede', err));
}

// The timer (server.js). Synced first, so a lost webhook cannot leave a change out of the round; while SystemOne does
// not answer, no round opens on old shows.
export async function openDue(now = new Date()) {
  if (!(await rounds.automaticDue(getPool(), now, TIME_ZONE, ROUND_OPEN_HOUR))) return;
  await sync({ now });
  await notify(await withTransaction(async (client) => {
    await imports.lock(client);
    const { automatic } = await settings.get(client);
    return automatic && (await rounds.openWeekly(client, now, TIME_ZONE, ROUND_OPEN_HOUR)) ? begin(client, now) : null;
  }));
}

async function requireOpenable(client) {
  if (!(await settings.get(client)).automatic) throw conflict('Automatisk drift er slået fra', []);
  if (await rounds.active(client)) throw conflict('Der er allerede en runde, som venter på koordinatoren', []);
}

export async function open(actorUserId, now = new Date()) {
  await requireOpenable(getPool());
  await sync({ actorUserId, now });
  const { id, mail } = await withTransaction(async (client) => {
    await imports.lock(client);
    await requireOpenable(client);
    await rounds.openNow(client, now, TIME_ZONE, actorUserId);
    const round = await rounds.active(client);
    const mail = await begin(client, now);
    // Thrown, so the empty round is never written
    if (!mail) throw conflict('Der er ingen ændringer at godkende', []);
    await securityEvents.record(client, 'round_opened', { actorUserId });
    return { id: round.id, mail };
  });
  await notify(mail);
  return { id };
}

// The coordinator's only approval: everything in the round, and the send to the agents with it. changesVersion is the
// one the page showed, so nothing that arrived since is approved unseen.
export async function approve(roundId, changesVersion, actorUserId, now = new Date()) {
  const recipients = await withTransaction(async (client) => {
    await imports.lock(client);
    const round = await rounds.findOpen(client, roundId);
    if (!round) throw notOpen();
    if (!round.automatic) throw conflict('Runden godkendes trin for trin', []);
    if (round.approvals.send.at) throw conflict('Runden er allerede godkendt', []);
    const { showIds, version } = await showChanges.awaitingCoordinator(client);
    if (version !== changesVersion) throw conflict(STALE, []);

    const approved = await showChanges.approve(client, { stage: 'coordinator', showIds, actorUserId });
    if (approved.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    for (const step of ['review', 'corrections']) await rounds.setStep(client, roundId, step, actorUserId);
    const sent = await sendIn(client, actorUserId, {}, now);
    await advance(client, now);
    return sent;
  });
  await mailCheckups(recipients);
}
