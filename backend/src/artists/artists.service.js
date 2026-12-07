import { localToday } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showFreelancers from '../repositories/showFreelancers.js';

const notFound = () => new HttpError(404, 'not_found', 'Artisten findes ikke');

export function list(q) {
  return artists.list(getPool(), q);
}

export async function detail(id) {
  const artist = await artists.findDetail(getPool(), id);
  if (!artist) throw notFound();
  const { outOfSync, edited } = await showFreelancers.countComing(getPool(), id, localToday());
  return { ...artist, showsOutOfSync: outOfSync, showsFreelancersEdited: edited };
}

// Coming shows only: a past show's freelancers are what happened. Under the import lock, like an import.
export function syncFreelancers(id, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await artists.findDetail(client, id))) throw notFound();
    const shows = await showFreelancers.syncComing(client, id, localToday(now));
    await securityEvents.record(client, 'show_freelancers_synced', { actorUserId });
    return { shows };
  });
}
