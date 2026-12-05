import * as corrections from '../../repositories/corrections.js';
import * as securityEvents from '../../repositories/securityEvents.js';
import { FIELDS } from '../fields.js';

// Open corrections meet an import (data-model.md, "Import og åben rettelse på feltet"). Pure up to
// applyCorrections, so preview and apply decide alike and the token covers the outcome.

const DATES = ['start_date', 'end_date'];
const same = (field, a, b) => FIELDS[field].display(a) === FIELDS[field].display(b);

export async function openCorrections(client, showIds) {
  const byShow = new Map();
  for (const c of await corrections.openForShows(client, showIds)) {
    byShow.set(c.showId, [...(byShow.get(c.showId) ?? []), c]);
  }
  return byShow;
}

// quiet fields take the import's value without a change to approve: SystemOne now has the corrected
// value, as when the coordinator marks it done (FR-021)
function correctPair(pair, open = []) {
  const quiet = [];
  const closes = [];
  const resets = [];
  const pinned = [];
  for (const c of open) {
    const value = pair.row[c.field];
    if (same(c.field, value, c.correctedValue)) {
      closes.push(c.id);
      quiet.push(c.field);
    } else if (same(c.field, value, c.systemoneValue)) {
      // SystemOne is not fixed yet; the corrected value stands meanwhile (BPMN, parallel)
      if (c.applied) pinned.push(c);
    } else {
      // A third value is SystemOne moving on: a normal change, and the correction waits for it again
      resets.push({ id: c.id, value });
    }
  }
  const row = { ...pair.row, ...Object.fromEntries(pinned.map((c) => [c.field, pair.show[c.field]])) };
  // The dates are a pair: a corrected date that ends the show before the import's other date cannot
  // stand, so SystemOne has moved on there too
  if (row.end_date < row.start_date) {
    for (const c of pinned.filter((p) => DATES.includes(p.field))) {
      row[c.field] = pair.row[c.field];
      resets.push({ id: c.id, value: pair.row[c.field] });
    }
  }
  return { ...pair, row, quiet, closes, resets };
}

export const correctPairs = (pairs, openByShow) => pairs.map((p) => correctPair(p, openByShow.get(p.show.id)));

export async function applyCorrections(client, pairs, actorUserId) {
  for (const { id, value } of pairs.flatMap((p) => p.resets)) await corrections.updateSystemoneValue(client, id, value);
  const closes = pairs.flatMap((p) => p.closes);
  if (!closes.length) return;
  await corrections.resolve(client, closes, 'import', actorUserId);
  await securityEvents.record(client, 'correction_resolved', { actorUserId });
}
