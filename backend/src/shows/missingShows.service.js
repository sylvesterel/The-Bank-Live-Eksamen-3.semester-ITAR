import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as missingShows from '../repositories/missingShows.js';
import * as securityEvents from '../repositories/securityEvents.js';

// A report only asks for the show to be made in SystemOne; it never makes one (constitution I). Writes
// run under the import lock, since an open report lets an import update a locked round.

export function list() {
  return missingShows.listOpen(getPool());
}

const empty = (text) => text?.trim() || null;

export function report({ artistId, startDate, venue, city, note }, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const values = { artistId, startDate, venue: empty(venue), city: empty(city), note: empty(note), createdBy: actorUserId };
    const id = await missingShows.insert(client, values).catch((err) => {
      if (err.code === '23503') throw new HttpError(400, 'bad_request', 'Artisten findes ikke');
      throw err;
    });
    await securityEvents.record(client, 'missing_show_reported', { actorUserId });
    return { id };
  });
}

export function close(id, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await missingShows.close(client, id, actorUserId))) {
      throw new HttpError(404, 'not_found', 'Det manglende show findes ikke eller er allerede lukket');
    }
    await securityEvents.record(client, 'missing_show_closed', { actorUserId });
  });
}
