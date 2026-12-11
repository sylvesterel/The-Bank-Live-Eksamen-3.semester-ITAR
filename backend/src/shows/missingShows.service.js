import { getPool, withTransaction } from '../db/pool.js';
import { isCoordinator } from '../http/authorize.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as imports from '../repositories/imports.js';
import * as missingShows from '../repositories/missingShows.js';
import * as securityEvents from '../repositories/securityEvents.js';

// A report only asks for the show to be made in SystemOne; it never makes one (constitution I). Writes
// run under the import lock, since an open report lets an import update a locked round.

export function list({ artistId = null } = {}) {
  return missingShows.listOpen(getPool(), artistId);
}

const empty = (text) => text?.trim() || null;

// 006 FR-006: the artist's agent knows of shows before SystemOne does, so they report too. A deactivated agent
// counts as none, as for the check-up.
async function mayReport(client, artistId, user) {
  if (await isCoordinator(user, client)) return;
  const [artist] = await artists.checkupRecipients(client, [artistId]);
  if (!artist) throw new HttpError(400, 'bad_request', 'Artisten findes ikke');
  if (artist.assigneeUserId !== user.id) {
    throw new HttpError(403, 'forbidden', 'Kun artistens agent, den ansvarlige koordinator og administratorer kan melde et manglende show');
  }
}

export function report({ artistId, startDate, venue, city, note }, user) {
  const actorUserId = user.id;
  return withTransaction(async (client) => {
    await mayReport(client, artistId, user);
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
