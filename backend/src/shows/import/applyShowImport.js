import { parseSystemoneName } from '../../artists/systemoneName.js';
import { withTransaction } from '../../db/pool.js';
import { HttpError, rethrowConflict } from '../../http/errors.js';
import * as artists from '../../repositories/artists.js';
import * as imports from '../../repositories/imports.js';
import * as missingShows from '../../repositories/missingShows.js';
import * as securityEvents from '../../repositories/securityEvents.js';
import * as setups from '../../repositories/setups.js';
import * as showChanges from '../../repositories/showChanges.js';
import * as showFreelancers from '../../repositories/showFreelancers.js';
import * as shows from '../../repositories/shows.js';
import { afterImport, beforeImport, requireManual } from '../../rounds/rounds.service.js';
import { applyCorrections, correctPairs } from './applyCorrections.js';
import { missingOf, readShowPlan } from './planShowImport.js';
import { describe, diffPair, summarize } from './showDiff.js';

const CHANGED = 'Data er ændret siden forhåndsvisningen. Upload filen igen.';
// The same answer for an unknown show and one that is not a candidate, so ids reveal nothing
const BAD_CHOICES = 'Vælg et af de foreslåede shows eller "Nyt show" for hvert muligt match';
const badChoices = () => new HttpError(400, 'bad_request', BAD_CHOICES);
const BAD_EXCLUSIONS = 'Vælg kun shows fra forhåndsvisningen';

// matches is "row:showId|new,…" (pattern in openapi.yaml) and must cover exactly the possible matches
function resolveChoices({ pairs, possible, unmatchedRows, unmatchedShows }, matches, today) {
  const choices = new Map();
  for (const part of matches ? matches.split(',') : []) {
    const [row, choice] = part.split(':');
    if (choices.has(row)) throw badChoices();
    choices.set(row, choice);
  }
  if (choices.size !== possible.length) throw badChoices();

  const chosen = [];
  const newRows = [...unmatchedRows];
  for (const { row, candidates } of possible) {
    const choice = choices.get(String(row.row));
    const show = candidates.find((s) => String(s.id) === choice);
    if (choice === 'new') newRows.push(row);
    else if (show && !chosen.some((p) => p.show === show)) chosen.push({ row, show });
    else throw badChoices();
  }
  const missing = missingOf(unmatchedShows.filter((s) => !chosen.some((p) => p.show === s)), today);
  return { pairs: [...pairs, ...chosen], newRows, missing };
}

// excludeRows names the plan's new rows, excludeShows its existing shows (patterns in openapi.yaml).
// Anything else is one answer, so ids reveal nothing.
function resolveExclusions({ newRows, pairs, missing }, { excludeRows, excludeShows }) {
  const pick = (list, items, key) =>
    (list ? list.split(',') : []).map((value) => {
      const item = items.find((i) => String(key(i)) === value);
      if (!item) throw new HttpError(400, 'bad_request', BAD_EXCLUSIONS);
      return item;
    });
  return {
    excludedRows: new Set(pick(excludeRows, newRows, (r) => r.row)),
    excludedShowIds: pick(excludeShows, [...pairs.map((p) => p.show), ...missing], (s) => s.id).map((s) => s.id),
  };
}

// The extract is SystemOne's truth, so the show takes the new values at once; the change rows are
// what the coordinator and agent approve afterwards (FR-011, FR-014)
async function applyPair(client, { row, show, quiet }, pending, values, importId) {
  const showId = show.id;
  const { diffs: all, absorbedBy } = diffPair(row, show, pending, quiet);
  if (all.length) await shows.updateFields(client, showId, values);
  // A quiet field that reverts still removes the change it makes stale
  const diffs = all.filter((d) => d.revert || !d.quiet);
  if (show.presence !== 'present') {
    if (show.presence === 'missing') await showChanges.deletePending(client, showId, 'missing');
    await shows.setPresence(client, showId, 'present');
  }
  if (absorbedBy) {
    if (diffs.length || show.presence === 'cancelled') await showChanges.upsertKind(client, { showId, importId, kind: absorbedBy });
    return;
  }
  for (const { field, from, to, revert } of diffs) {
    if (revert) await showChanges.deletePending(client, showId, 'changed', field);
    else await showChanges.upsertChanged(client, { showId, importId, field, oldValue: from, newValue: to });
  }
}

async function execute(client, resolved, work, actorUserId) {
  const importId = await shows.insertImport(client, actorUserId);
  const setupIds = new Map(work.setupIds);
  // A corrected setup that the import keeps (applyCorrections.js) need not be in the file
  for (const { show } of resolved.pairs) setupIds.set(show.setup, show.setupId);
  for (const systemoneName of work.newSetups) {
    const { artistName, setupName } = parseSystemoneName(systemoneName);
    const artistId = await artists.findOrCreateByName(client, artistName);
    setupIds.set(systemoneName, await setups.insert(client, { artistId, name: setupName, systemoneName }));
  }
  const values = (row) => ({ ...row, setupId: setupIds.get(row.setup) });
  const created = [];
  const excluded = [...resolved.excludedShowIds];
  for (const row of resolved.newRows) {
    const showId = await shows.insert(client, values(row));
    await showChanges.upsertKind(client, { showId, importId, kind: 'new' });
    created.push(showId);
    if (resolved.excludedRows.has(row)) excluded.push(showId);
  }
  for (const { row, show } of resolved.pairs) {
    if (row.systemoneId && !show.systemoneId) await shows.setSystemoneId(client, show.id, row.systemoneId);
  }
  await missingShows.resolveByShows(client, created, actorUserId);
  if (excluded.length) {
    await shows.excludeFromRound(client, excluded, actorUserId);
    await securityEvents.record(client, 'show_send_excluded', { actorUserId });
  }

  // Only these shows get the setup's freelancers; every other show keeps its own (contract 10)
  const copyFreelancers = [...created];
  for (const pair of resolved.pairs) {
    const showValues = values(pair.row);
    await applyPair(client, pair, work.pendingByShow.get(pair.show.id), showValues, importId);
    if (showValues.setupId !== pair.show.setupId) copyFreelancers.push(pair.show.id);
  }
  await showFreelancers.copyFromSetup(client, copyFreelancers);
  await applyCorrections(client, resolved.pairs, actorUserId);
  for (const { id } of resolved.missing) {
    await showChanges.upsertKind(client, { showId: id, importId, kind: 'missing' });
    await shows.setPresence(client, id, 'missing');
  }
}

// options: the choices and exclusions of apply's query; an API's plan has none to make
export function resolvePlan({ work }, { matches, ...exclusions } = {}) {
  const chosen = resolveChoices(work.match, matches, work.today);
  return { ...chosen, pairs: correctPairs(chosen.pairs, work.openByShow), ...resolveExclusions(chosen, exclusions) };
}

// Writes the plan, from a file or from SystemOne's API. actorUserId is null when nobody asked for it.
export async function applyPlan(client, { possible, work }, resolved, actorUserId) {
  await execute(client, resolved, work, actorUserId);
  await securityEvents.record(client, 'shows_imported', { actorUserId });
  const summary = summarize(describe(resolved, work.pendingByShow, work.newSetups), possible.length);
  const upToDate = ['new', 'changed', 'missing', 'returned', 'newSetups'].every((key) => summary[key] === 0);
  return { summary, upToDate };
}

// The plan is recomputed under the lock; the token proves it is the one the coordinator saw (FR-006).
// options are the validated query (openapi.yaml). now is a parameter, so tests can open the round at a
// simulated time.
export function applyShowImport(buffer, { token, mode, ...options }, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    await requireManual(client);
    const plan = await readShowPlan(client, buffer);
    if (plan.errors.length) throw new HttpError(400, 'bad_request', 'Filen har ugyldige rækker. Ret dem, og upload igen.');
    if (plan.token !== token) throw new HttpError(409, 'conflict', CHANGED);
    const resolved = resolvePlan(plan, options);
    await beforeImport(client, mode, actorUserId);
    // A manual change committed after the plan was read can still collide with it
    const result = await applyPlan(client, plan, resolved, actorUserId).catch(rethrowConflict(CHANGED));
    await afterImport(client, { actorUserId, now });
    return result;
  });
}
