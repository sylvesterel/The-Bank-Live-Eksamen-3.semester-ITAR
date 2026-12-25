import { localToday } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as imports from '../repositories/imports.js';
import * as settings from '../repositories/settings.js';
import { settle } from '../rounds/advance.js';
import { applyPlan, resolvePlan } from '../shows/import/applyShowImport.js';
import { matchLinked } from '../shows/import/matchShows.js';
import { planShows } from '../shows/import/planShowImport.js';
import { fetchShowRows } from './client.js';

const SHOWN_ERRORS = 3;

function problemOf({ errors, warnings, summary, work }) {
  const problems = [];
  if (errors.length) {
    const shown = errors.slice(0, SHOWN_ERRORS).map((e) => `${e.systemoneId}: ${e.message}`);
    const more = errors.length > SHOWN_ERRORS ? [`og ${errors.length - SHOWN_ERRORS} mere`] : [];
    problems.push(`${errors.length} ${errors.length === 1 ? 'show' : 'shows'} i SystemOne kan ikke læses og er sprunget over. ${[...shown, ...more].join('. ')}.`);
  }
  if (warnings.length) {
    problems.push(`${summary.missing} af ${work.coming} kommende shows mangler i SystemOne. Tjek, at det er rigtigt, før runden godkendes.`);
  }
  return problems.join(' ') || null;
}

// Makes Back Office's shows as SystemOne's. The caller holds the import lock, and the shows are fetched under it, so an
// older answer never overwrites a newer one. The changes collect until the next round, so a sync opens none.
export async function syncIn(client, { actorUserId = null, now = new Date() } = {}) {
  const read = await fetchShowRows();
  const plan = await planShows(client, read, { today: localToday(now), match: matchLinked });
  // Every coming show would become missing, and a fault in SystemOne is far likelier than an empty tour plan
  if (!read.rows.length && !read.errors.length && plan.work.coming) {
    throw new HttpError(502, 'systemone_unavailable', 'SystemOne svarede uden shows, så intet er ændret.');
  }
  const result = await applyPlan(client, plan, resolvePlan(plan), actorUserId);
  await settings.setSynced(client, problemOf(plan));
  await settle(client, now);
  return result;
}

// null when automatic is off. The problem is saved after the rollback, so the round's page can say what is wrong.
export async function sync(options) {
  try {
    return await withTransaction(async (client) => {
      await imports.lock(client);
      return (await settings.get(client)).automatic ? syncIn(client, options) : null;
    });
  } catch (err) {
    await settings.setSyncProblem(getPool(), err instanceof HttpError ? err.message : 'Ændringerne fra SystemOne kunne ikke gemmes.');
    throw err;
  }
}

// Every sync fetches everything, so the webhooks that arrive during one share the next. Without it a burst of changes
// would hold every database connection waiting for the lock.
let running = Promise.resolve();
let next = null;

export function syncSoon() {
  next ??= running.catch(() => {}).then(() => {
    next = null;
    running = sync();
    return running;
  });
  return next;
}
