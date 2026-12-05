import { withTransaction } from '../db/pool.js';
import { HttpError, rethrowConflict } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import * as shows from '../repositories/shows.js';

// Under the import lock, so the sync never interleaves with an import copying the same shows
export function sync(showId, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const counts = await showFreelancers.syncShow(client, showId);
    if (!counts) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    await securityEvents.record(client, 'show_freelancers_synced', { actorUserId });
    return counts;
  });
}

async function editShow(showId, actorUserId, edit) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await shows.findById(client, showId))) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    const result = await edit(client);
    await securityEvents.record(client, 'show_freelancers_edited', { actorUserId });
    return result;
  });
}

// A hand-made change marks the show, so the artist's mass update leaves it alone (FR-048)
export function add(showId, { freelancerId, relation }, actorUserId) {
  return editShow(showId, actorUserId, async (client) => {
    const added = await showFreelancers
      .add(client, { showId, freelancerId, relation: relation.trim(), actorUserId })
      .catch(rethrowConflict('Freelanceren er allerede på showet'));
    if (!added) throw new HttpError(400, 'bad_request', 'Vælg en aktiv freelancer');
    return showFreelancers.findMember(client, showId, freelancerId);
  });
}

export function remove(showId, freelancerId, actorUserId) {
  return editShow(showId, actorUserId, async (client) => {
    if (!(await showFreelancers.remove(client, { showId, freelancerId, actorUserId }))) {
      throw new HttpError(404, 'not_found', 'Freelanceren er ikke på showet');
    }
  });
}
