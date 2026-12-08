import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as employees from '../repositories/employees.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import { mailCheckups } from '../shows/checkups.service.js';

// FR-023: at most one agent, and only an active employee; null removes the agent. A check-up sent
// while the artist had no agent (or another one) goes to the new agent, so it never waits unseen. Under
// the import lock like "Send til agenter", so a send cannot mail the old agent while this reads no check-up.
export async function setAgent(actorUserId, artistId, userId) {
  const recipients = await withTransaction(async (client) => {
    await imports.lock(client);
    if (userId !== null && !(await employees.findById(client, userId))?.isActive) {
      throw new HttpError(400, 'bad_request', 'Agenten skal være en aktiv medarbejder');
    }
    const [checkup] = await showChanges.openCheckups(client, artistId);
    if (!(await artists.setAgent(client, artistId, userId))) throw new HttpError(404, 'not_found', 'Artisten findes ikke');
    await securityEvents.record(client, 'artist_agent_changed', { actorUserId, subjectUserId: userId });
    // A check-up taken over is not the agent's, so a new agent is not mailed about it (005 FR-007)
    const newAgent = checkup && !checkup.takenBy && userId !== null && checkup.agent?.id !== userId;
    return newAgent ? artists.checkupRecipients(client, [artistId]) : [];
  });
  await mailCheckups(recipients);
}
