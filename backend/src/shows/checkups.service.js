import { getConfig } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { agentCheckupMail } from '../mail/agentCheckupMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as artists from '../repositories/artists.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as mondayTasks from '../repositories/mondayTasks.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import { ensureMondayTask } from '../tasks/mondayTask.js';

const checkupLink = (artistId) => `${getConfig().frontendOrigin}/opgaver/tjek-up/${artistId}`;

// "Send til agenter" (FR-024, FR-025). Under the import lock, so no import or correction changes
// which artists are ready while they are sent.
export async function send(actorUserId) {
  const recipients = await withTransaction(async (client) => {
    await imports.lock(client);
    const { responsibleCoordinator } = await settings.get(client);
    if (!responsibleCoordinator) throw new HttpError(409, 'conflict', 'Der er ikke valgt en ansvarlig koordinator');
    await ensureMondayTask(client, new Date());
    const artistIds = await showChanges.sendReady(client, await corrections.openCoordinatorArtistIds(client));
    // A send that found no ready artist did not do the round, so the Monday task stays open
    if (!artistIds.length) return [];
    // Every ready artist is sent now, which is what the Monday task asks for (FR-032)
    await mondayTasks.closeOpen(client, 'sent', actorUserId);
    await securityEvents.record(client, 'agents_notified', { actorUserId });
    return artists.checkupRecipients(client, artistIds, responsibleCoordinator.id);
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
