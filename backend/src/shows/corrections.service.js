import { getPool, withTransaction } from '../db/pool.js';
import { isCoordinator } from '../http/authorize.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as setups from '../repositories/setups.js';
import * as showChanges from '../repositories/showChanges.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import * as shows from '../repositories/shows.js';
import { advance } from '../rounds/advance.js';
import { correctionsShown, current } from '../rounds/rounds.service.js';
import { updateShow } from '../systemone/client.js';
import { syncIn } from '../systemone/sync.service.js';
import { correctionsNotice, sendNotice } from './correctionsNotice.js';
import { displayValue as display, FIELDS } from './fields.js';

// Constitution I (v3.0.0): Back Office changes its copy of a show only by an import or a correction, which
// stands on the show from the moment it is made. Every write runs under the import lock, so an import
// never plans on corrections that change under it. With automatic on, an approved correction is also written to
// SystemOne, before anything closes here. If our own commit fails afterwards, the next sync finds the value there and
// closes it (applyCorrections.js), so nothing needs undoing.

const badRequest = (message) => new HttpError(400, 'bad_request', message);
const END_BEFORE_START = 'Slutdato er før startdato';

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
    if (err.code === '23514') throw badRequest(END_BEFORE_START);
    throw err;
  });
  if (field === 'setup') await showFreelancers.copyFromSetup(client, [showId]);
}

// The coordinator's correction while reviewing an automatic round: SystemOne gets it at once, and the sync brings it
// back as SystemOne's own value, so the round is approved with it
async function correctInSystemone(client, show, values, user, now) {
  if (!(await isCoordinator(user, client))) {
    throw new HttpError(403, 'forbidden', 'Kun den ansvarlige koordinator og administratorer retter i SystemOne');
  }
  const { start_date: start, end_date: end } = { ...show, ...values };
  if (end < start) throw badRequest(END_BEFORE_START);
  await updateShow(show.systemoneId, values);
  await securityEvents.record(client, 'correction_created', { actorUserId: user.id });
  await syncIn(client, { actorUserId: user.id, now });
}

// Only inside the week's round: in the review or in an open check-up. A correction anywhere else would change a
// show no one reviews, and could reach production unseen.
// checkup comes from the page the correction is made on, not from the show's state (analyse C1). The
// agent corrects until the coordinator sends the artist on; one made after the agent's approval
// goes to the coordinator at once, since no approval is left to send it (FR-026).
// Returns the open correction, or undefined when it went straight to SystemOne.
export async function create(showId, { field, value, checkup }, user, now = new Date()) {
  const actorUserId = user.id;
  const { correction, notice, artistId } = await withTransaction(async (client) => {
    await imports.lock(client);
    const show = await shows.findById(client, showId);
    if (!show) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    const checkupOf = checkup ? await showChanges.checkupRound(client, showId) : null;
    if (checkup && !checkupOf.open) throw new HttpError(409, 'conflict', 'Showet er ikke i et åbent tjek-up');
    if (!checkup && !(await showChanges.inReview(client, showId))) {
      throw new HttpError(409, 'conflict', 'Et show rettes kun i ugerunden: i gennemgangen eller i agentens tjek-up');
    }
    const correctedValue = await parseValue(client, field, value);
    const open = (await corrections.openForShows(client, [showId])).find((c) => c.field === field);
    // The show may hold an agent's value, so SystemOne's is the open correction's when there is one
    const systemoneValue = open ? open.systemoneValue : show[field];
    if (display(field, correctedValue) === display(field, systemoneValue)) {
      throw badRequest(`${FIELDS[field].label} har allerede den værdi i SystemOne`);
    }
    if (!checkup && (await settings.get(client)).automatic) {
      await correctInSystemone(client, show, { [field]: correctedValue }, user, now);
      return {};
    }
    const id = await corrections.upsertOpen(client, {
      showId, field, systemoneValue, correctedValue, createdBy: actorUserId, applied: true, roundId: checkupOf?.roundId,
    });
    // FR-022: every correction stands on the show at once; SystemOne is fixed in parallel
    await setShowField(client, showId, field, correctedValue);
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

// outsideRounds: only those no round shows, for "Ret i SystemOne" (the same rule as its task)
export async function list(outsideRounds, now = new Date()) {
  const scope = outsideRounds ? correctionsShown(await current(now)) : null;
  return (await corrections.listOpen(getPool(), scope)).map(toCorrection);
}

// A show's corrections go in one call, since a new start date may only be valid with its end date
async function writeToSystemone(client, ids) {
  for (const [systemoneId, found] of Map.groupBy(await corrections.openByIds(client, ids), (c) => c.systemoneId)) {
    await updateShow(systemoneId, Object.fromEntries(found.map((c) => [c.field, c.correctedValue])));
  }
}

// FR-021: the show gets the value without a new change to approve, since SystemOne now has it
export function done(ids, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if ((await settings.get(client)).automatic) await writeToSystemone(client, ids);
    const resolved = await corrections.resolve(client, ids, 'done', actorUserId);
    for (const c of resolved) if (!c.applied) await setShowField(client, c.showId, c.field, c.correctedValue);
    if (resolved.length) await securityEvents.record(client, 'correction_resolved', { actorUserId });
    await advance(client, now);
    return { done: resolved.length };
  });
}

// FR-019: a rejected correction gives the show SystemOne's value back. An agent's also sends the field
// back to the agent's check-up, so production never gets a value the agent has not seen (analyse H3).
export function reject(id, reason, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    if (!reason.trim()) throw badRequest('Skriv en begrundelse');
    await imports.lock(client);
    const [c] = await corrections.resolve(client, [id], 'rejected', actorUserId, reason.trim());
    if (!c) throw new HttpError(404, 'not_found', 'Rettelsen findes ikke eller er allerede lukket');
    if (c.applied) await setShowField(client, c.showId, c.field, c.systemoneValue);
    if (c.applied && c.roundId) {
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
    await advance(client, now);
  });
}
