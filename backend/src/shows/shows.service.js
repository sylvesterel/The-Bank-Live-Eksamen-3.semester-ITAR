import { localToday } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as freelancers from '../repositories/freelancers.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as shows from '../repositories/shows.js';
import { reviewAgain } from '../rounds/rounds.service.js';
import { forShow, member } from '../staffing/staffing.service.js';
import { changeTags } from './changeTags.js';
import { toCorrection } from './corrections.service.js';
import { FIELDS } from './fields.js';

// Change values are already display text; label is null for kinds that cover the whole show
const toChange = (c) => ({ ...c, label: FIELDS[c.field]?.label ?? null });

// Showets status (data-model.md "Afledte værdier"): open agent corrections never block it, and a
// change the agent has approved is done, even while the agent may still correct it
function toShow(row) {
  const changes = row.changes.map(toChange);
  const waiting = changes.filter((c) => c.step !== 'checked');
  const state = row.presence === 'cancelled' ? 'cancelled' : waiting.length ? 'pending' : 'approved';
  const tags = changeTags(waiting.map(({ kind, field, oldValue, newValue }) => ({ kind, field, from: oldValue, to: newValue })));
  return { ...row, changes, state, tags };
}

// FR-008: a period as the dates it covers, from today in Copenhagen; past runs newest first
function period(name = 'coming', now) {
  const today = localToday(now);
  return { coming: { from: today }, past: { before: today, newestFirst: true }, all: {} }[name];
}

// 006 FR-003: from and to narrow the period, so "past" in a summer is still only the summer's past shows.
// ISO dates compare as text.
export async function list({ period: name, from, to, ...filter }, now = new Date()) {
  const p = period(name, now);
  const later = [p.from, from].filter(Boolean).sort().at(-1) ?? null;
  const { items, total } = await shows.list(getPool(), { ...filter, ...p, from: later, to });
  return { items: items.map(toShow), total };
}

export async function detail(id) {
  const show = await shows.detail(getPool(), id);
  if (!show) throw new HttpError(404, 'not_found', 'Showet findes ikke');
  return { ...toShow(show), corrections: (await corrections.forShow(getPool(), id)).map(toCorrection), staffing: await forShow(id) };
}

export async function listForFreelancer(freelancerId, { period: name, limit, offset }, now = new Date()) {
  if (!(await freelancers.findById(getPool(), freelancerId))) {
    throw new HttpError(404, 'not_found', 'Freelanceren findes ikke');
  }
  // On a show the freelancer is still on, the answer is derived exactly as on the staffing page (FR-012); on one
  // they were taken off, the last answer stands (FR-014)
  const { items, total } = await shows.listForFreelancer(getPool(), freelancerId, { ...period(name, now), limit, offset });
  return {
    items: items.map(({ onShow, requestedAt, ...show }) => ({
      ...toShow(show),
      member: onShow ? member({ requestedAt, ...show.answer }, show.productionAt, now) : null,
    })),
    total,
  };
}

// Undoes a show taken out of the round by mistake. Under the import lock, since its changes join the
// round again and the import's plan shows the mark.
export function includeInRound(id, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await shows.includeInRound(client, id))) {
      throw new HttpError(404, 'not_found', 'Showet findes ikke eller er allerede med i runden');
    }
    await reviewAgain(client);
    await securityEvents.record(client, 'show_send_included', { actorUserId });
  });
}
