import { getPool } from '../db/pool.js';
import * as settings from '../repositories/settings.js';
import { HttpError } from './errors.js';

// The permission table in spec.md is the source of truth for where these are used
export function requireInternal(req, res, next) {
  if (req.user.kind !== 'employee') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  next();
}

// A freelancer's own shows and answers (003 FR-016); the freelancer is always req.user, never input
export function requireFreelancer(req, res, next) {
  if (req.user.kind !== 'freelancer') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  next();
}

// The coordinator's own work (FR-020, 005 FR-006): only the responsible coordinator, and the administrators, who
// answer for it when none is chosen and can step in when the coordinator is away
export async function requireCoordinator(req, res, next) {
  if (req.user.kind !== 'employee') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  if (req.user.role === 'admin') return next();
  const { responsibleCoordinator } = await settings.get(getPool());
  if (responsibleCoordinator?.id !== req.user.id) {
    throw new HttpError(403, 'forbidden', 'Kun den ansvarlige koordinator og administratorer har adgang');
  }
  next();
}
