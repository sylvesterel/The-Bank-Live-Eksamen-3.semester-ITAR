import { getPool } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as freelancers from '../repositories/freelancers.js';
import * as shows from '../repositories/shows.js';
import { toCorrection } from './corrections.service.js';
import { FIELDS } from './fields.js';

const KINDS = ['new', 'changed', 'missing', 'returned'];

// Change values are already display text; label is null for kinds that cover the whole show
const toChange = (c) => ({ ...c, label: FIELDS[c.field]?.label ?? null });

// Showets status (data-model.md "Afledte værdier"): open agent corrections never block it, and a
// change the agent has approved is done, even while the agent may still correct it
function toShow(row) {
  const changes = row.changes.map(toChange);
  const waiting = changes.filter((c) => c.step !== 'checked');
  const state = row.presence === 'cancelled' ? 'cancelled' : waiting.length ? 'pending' : 'approved';
  const badges = KINDS.filter((kind) => waiting.some((c) => c.kind === kind));
  return { ...row, changes, state, badges };
}

export async function list(artistId) {
  return (await shows.list(getPool(), { artistId })).map(toShow);
}

export async function detail(id) {
  const show = await shows.detail(getPool(), id);
  if (!show) throw new HttpError(404, 'not_found', 'Showet findes ikke');
  return { ...toShow(show), corrections: (await corrections.forShow(getPool(), id)).map(toCorrection) };
}

export async function listForFreelancer(freelancerId) {
  if (!(await freelancers.findById(getPool(), freelancerId))) {
    throw new HttpError(404, 'not_found', 'Freelanceren findes ikke');
  }
  return (await shows.listForFreelancer(getPool(), freelancerId)).map(toShow);
}
