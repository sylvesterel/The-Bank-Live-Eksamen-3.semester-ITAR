import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showFreelancers from '../repositories/showFreelancers.js';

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
