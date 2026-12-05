import { getConfig } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { agentCheckupMail } from '../mail/agentCheckupMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as artists from '../repositories/artists.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import { approveSend } from '../rounds/rounds.service.js';

const checkupLink = (artistId) => `${getConfig().frontendOrigin}/opgaver/tjek-up/${artistId}`;

// "Send til agenter" (FR-024, FR-025) is step 4 of the active round. Under the import lock, so no
// import or correction changes which artists are ready while they are sent.
export async function send(actorUserId, now = new Date()) {
  const recipients = await withTransaction(async (client) => {
    await imports.lock(client);
    const { roundId, coordinatorId } = await approveSend(client, actorUserId, now);
    const artistIds = await showChanges.sendReady(client, await corrections.openCoordinatorArtistIds(client), roundId);
    // The freelancers the agent sees are the ones the shows keep (contract 14)
    await showFreelancers.lockForRound(client, roundId, actorUserId);
    if (!artistIds.length) return [];
    await securityEvents.record(client, 'agents_notified', { actorUserId });
    return artists.checkupRecipients(client, artistIds, coordinatorId);
  });
  // After commit, so a failed mail never rolls back the coordinator's work; the task is in "Opgaver" anyway
  await Promise.all(
    recipients.map((r) =>
      sendMail({ to: r.email, ...agentCheckupMail(r.artistName, checkupLink(r.artistId)) }).catch((err) =>
        console.error(`Tjek-up-mail for artist ${r.artistId} fejlede`, err),
      ),
    ),
  );
  return { artists: recipients.map(({ artistId, assigneeUserId, missingAgent }) => ({ artistId, assigneeUserId, missingAgent })) };
}
