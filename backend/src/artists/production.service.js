import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as employees from '../repositories/employees.js';
import * as securityEvents from '../repositories/securityEvents.js';

// 003 FR-001: at most one, and only an active employee; null removes them. Nothing is mailed: the
// staffing task moves to the new production manager by itself, since tasks are derived.
export function setProduction(actorUserId, artistId, userId) {
  return withTransaction(async (client) => {
    if (userId !== null && !(await employees.findById(client, userId))?.isActive) {
      throw new HttpError(400, 'bad_request', 'Den produktionsansvarlige skal være en aktiv medarbejder');
    }
    if (!(await artists.setProduction(client, artistId, userId))) throw new HttpError(404, 'not_found', 'Artisten findes ikke');
    await securityEvents.record(client, 'artist_production_changed', { actorUserId, subjectUserId: userId });
  });
}
