import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as employees from '../repositories/employees.js';
import * as securityEvents from '../repositories/securityEvents.js';

// FR-023: at most one agent, and only an active employee; null removes the agent
export function setAgent(actorUserId, artistId, userId) {
  return withTransaction(async (client) => {
    if (userId !== null && !(await employees.findById(client, userId))?.isActive) {
      throw new HttpError(400, 'bad_request', 'Agenten skal være en aktiv medarbejder');
    }
    if (!(await artists.setAgent(client, artistId, userId))) throw new HttpError(404, 'not_found', 'Artisten findes ikke');
    await securityEvents.record(client, 'artist_agent_changed', { actorUserId, subjectUserId: userId });
  });
}
