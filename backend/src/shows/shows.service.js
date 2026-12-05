import { getPool } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as freelancers from '../repositories/freelancers.js';
import * as shows from '../repositories/shows.js';
import { FIELDS } from './fields.js';

const KINDS = ['new', 'changed', 'missing', 'returned'];

// Change values are already display text; label is null for kinds that cover the whole show
const toChange = (c) => ({ ...c, label: FIELDS[c.field]?.label ?? null });

// Showets status (data-model.md "Afledte værdier"): open agent corrections never block it
function toShow(row) {
  const changes = row.changes.map(toChange);
  const state = row.presence === 'cancelled' ? 'cancelled' : changes.length ? 'pending' : 'approved';
  const badges = KINDS.filter((kind) => changes.some((c) => c.kind === kind));
  return { ...row, changes, state, badges };
}

const display = (field, value) => (value === null ? null : FIELDS[field].display(value));

export const toCorrection = (c) => ({
  ...c,
  label: FIELDS[c.field].label,
  systemoneValue: display(c.field, c.systemoneValue),
  correctedValue: display(c.field, c.correctedValue),
});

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
