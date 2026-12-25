import { getConfig } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { agentCheckupMail } from '../mail/agentCheckupMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as artists from '../repositories/artists.js';
import * as imports from '../repositories/imports.js';
import * as rounds from '../repositories/rounds.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import { conflict, requireManual, sendableRound } from '../rounds/rounds.service.js';

const checkupLink = (artistId) => `${getConfig().frontendOrigin}/opgaver/tjek-up/${artistId}`;

// After commit, so a failed mail never rolls back the work; the task is in "Opgaver" anyway. An
// artist without an agent has no one to mail (checkupRecipients).
export async function mailCheckups(recipients) {
  await Promise.all(
    recipients.filter((r) => r.email).map((r) =>
      sendMail({ to: r.email, ...agentCheckupMail(r.artistName, checkupLink(r.artistId)) }).catch((err) =>
        console.error(`Tjek-up-mail for artist ${r.artistId} fejlede`, err),
      ),
    ),
  );
}

// "Send til agenter" (FR-024, FR-025) is step 4 of the active round, one agent at a time (005 FR-002): agentId
// picks the ready artists whose active agent it is, null those without one; without it, every ready artist goes.
// The caller holds the import lock, so no import or correction changes which artists are ready while they are sent, and
// mails the returned recipients after its commit.
export async function sendIn(client, actorUserId, { agentId } = {}, now) {
  const roundId = await sendableRound(client, now);
  const ready = await showChanges.readyArtists(client);
  const picked = agentId === undefined ? ready : ready.filter((a) => a.agentId === agentId);
  if (agentId !== undefined && !picked.length) {
    throw conflict('Agenten har ingen artister, der er klar', ['Hent runden igen; artisterne kan være sendt']);
  }
  const artistIds = await showChanges.sendReady(client, roundId, picked.map((a) => a.artistId));
  if (picked.length === ready.length) {
    await rounds.setStep(client, roundId, 'send', actorUserId);
    await securityEvents.record(client, 'round_step_approved', { actorUserId });
  }
  // An artist moved in sent on by an unresolved round has new changes for the agent, so it is sent on again (003 FR-023)
  await rounds.clearReleased(client, roundId, artistIds);
  // The freelancers the agent sees are the ones the shows keep (contract 14)
  await showFreelancers.lockForRound(client, roundId, actorUserId);
  if (!artistIds.length) return [];
  await securityEvents.record(client, 'agents_notified', { actorUserId });
  return artists.checkupRecipients(client, artistIds);
}

export async function send(actorUserId, options, now = new Date()) {
  const recipients = await withTransaction(async (client) => {
    await imports.lock(client);
    await requireManual(client);
    return sendIn(client, actorUserId, options, now);
  });
  await mailCheckups(recipients);
  return { artists: recipients.map(({ artistId, assigneeUserId, missingAgent }) => ({ artistId, assigneeUserId, missingAgent })) };
}

// 005 FR-006, FR-007: the check-up becomes the taker's task, and the agent hears no more of it. Under the import
// lock like the send, so an import cannot send a change back to the coordinator while it is taken over.
export function takeOver(actorUserId, artistId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await showChanges.takeOver(client, artistId, actorUserId))) {
      throw conflict('Artisten har ingen åben tjek-up', ['Tjek-up\'en er godkendt eller ikke sendt endnu']);
    }
    await securityEvents.record(client, 'checkup_taken_over', { actorUserId });
  });
}
