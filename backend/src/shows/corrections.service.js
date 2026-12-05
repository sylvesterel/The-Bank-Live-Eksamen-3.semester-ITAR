import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as setups from '../repositories/setups.js';
import * as showChanges from '../repositories/showChanges.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import * as shows from '../repositories/shows.js';
import { correctionsNotice, sendNotice } from './correctionsNotice.js';
import { FIELDS } from './fields.js';

// Constitution I (v2.3.0): Back Office changes its copy of a show only for an agent correction or a
// correction done in SystemOne. Every write runs under the import lock, so an import never plans
// on corrections that change under it.

const badRequest = (message) => new HttpError(400, 'bad_request', message);
const display = (field, value) => (value === null ? null : FIELDS[field].display(value));

export const toCorrection = (c) => ({
  ...c,
  label: FIELDS[c.field].label,
  systemoneValue: display(c.field, c.systemoneValue),
  correctedValue: display(c.field, c.correctedValue),
});

async function setupNamed(client, name) {
  const [setup] = await setups.findBySystemoneNames(client, [name]);
  if (!setup) throw badRequest(`${FIELDS.setup.label}: "${name}" findes ikke`);
  return setup;
}

// Stored as parsed. A correction always names a value, so empty (or a one-day show's missing end
// date) is not one. A setup is kept under its own spelling, as the import compares it exactly.
async function parseValue(client, field, raw) {
  const parsed = FIELDS[field].parse(raw);
  if ('error' in parsed) throw badRequest(parsed.error);
  if (parsed.value === null) throw badRequest(`${FIELDS[field].label} mangler`);
  return field === 'setup' ? (await setupNamed(client, parsed.value)).systemoneName : parsed.value;
}

// The show holds a setup's id where the correction holds its SystemOne name. A new setup brings its
// own freelancers, like a setup change from an import (contract 10).
async function setShowField(client, showId, field, value) {
  const stored = field === 'setup' ? (await setupNamed(client, value)).id : value;
  await shows.setField(client, showId, field, stored).catch((err) => {
    if (err.code === '23514') throw badRequest('Slutdato er før startdato');
    throw err;
  });
  if (field === 'setup') await showFreelancers.copyFromSetup(client, [showId]);
}

// checkup comes from the page the correction is made on, not from the show's state (analyse C1). The
// agent corrects until the coordinator sends the artist on; one made after the agent's approval
// goes to the coordinator at once, since no approval is left to send it (FR-026).
export async function create(showId, { field, value, checkup }, actorUserId) {
  const { correction, notice, artistId } = await withTransaction(async (client) => {
    await imports.lock(client);
    const show = await shows.findById(client, showId);
    if (!show) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    const checkupOf = checkup ? await showChanges.checkupRound(client, showId) : null;
    if (checkup && !checkupOf.open) throw new HttpError(409, 'conflict', 'Showet er ikke i et åbent tjek-up');
    const correctedValue = await parseValue(client, field, value);
    const open = (await corrections.openForShows(client, [showId])).find((c) => c.field === field);
    // The show may hold an agent's value, so SystemOne's is the open correction's when there is one
    const systemoneValue = open ? open.systemoneValue : show[field];
    if (display(field, correctedValue) === display(field, systemoneValue)) {
      throw badRequest(`${FIELDS[field].label} har allerede den værdi i SystemOne`);
    }
    const id = await corrections.upsertOpen(client, {
      showId, field, systemoneValue, correctedValue, createdBy: actorUserId, applied: checkup, roundId: checkupOf?.roundId,
    });
    // FR-022: the agent's value stands at once; a coordinator's waits for SystemOne, also when it
    // replaces an agent's
    if (checkup) await setShowField(client, showId, field, correctedValue);
    else if (open?.applied) await setShowField(client, showId, field, systemoneValue);
    await securityEvents.record(client, 'correction_created', { actorUserId });
    return {
      correction: toCorrection(await corrections.findById(client, id)),
      notice: checkup ? await correctionsNotice(client, checkupOf.artistId, [checkupOf.roundId]) : null,
      artistId: checkupOf?.artistId,
    };
  });
  await sendNotice(notice, artistId);
  return correction;
}

export async function list() {
  return (await corrections.listOpen(getPool())).map(toCorrection);
}

// FR-021: the show gets the value without a new change to approve, since SystemOne now has it
export function done(ids, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const resolved = await corrections.resolve(client, ids, 'done', actorUserId);
    for (const c of resolved) if (!c.applied) await setShowField(client, c.showId, c.field, c.correctedValue);
    if (resolved.length) await securityEvents.record(client, 'correction_resolved', { actorUserId });
    return { done: resolved.length };
  });
}

// FR-019: a rejected agent correction gives the show SystemOne's value back and the field back to the
// agent's check-up, so production never gets a value the agent has not seen (analyse H3)
export function reject(id, reason, actorUserId) {
  return withTransaction(async (client) => {
    if (!reason.trim()) throw badRequest('Skriv en begrundelse');
    await imports.lock(client);
    const [c] = await corrections.resolve(client, [id], 'rejected', actorUserId, reason.trim());
    if (!c) throw new HttpError(404, 'not_found', 'Rettelsen findes ikke eller er allerede lukket');
    if (c.applied) {
      await setShowField(client, c.showId, c.field, c.systemoneValue);
      await showChanges.resend(client, {
        showId: c.showId,
        field: c.field,
        oldValue: display(c.field, c.correctedValue),
        newValue: display(c.field, c.systemoneValue),
        roundId: c.roundId,
        actorUserId,
      });
    }
    await securityEvents.record(client, 'correction_resolved', { actorUserId });
  });
}
