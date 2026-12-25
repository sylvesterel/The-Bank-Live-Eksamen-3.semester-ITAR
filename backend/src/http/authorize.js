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
// answer for it when none is chosen and can step in when the coordinator is away. user is an employee.
export async function isCoordinator(user, client = getPool()) {
  if (user.role === 'admin') return true;
  const { responsibleCoordinator } = await settings.get(client);
  return responsibleCoordinator?.id === user.id;
}

// Closing a correction: in a manual round the coordinator has fixed it in SystemOne; automatic, the approval itself
// writes to SystemOne, and that is the administrators'
export async function requireCorrector(req, res, next) {
  const { automatic } = await settings.get(getPool());
  return automatic ? requireAdmin(req, res, next) : requireCoordinator(req, res, next);
}

export async function requireCoordinator(req, res, next) {
  if (req.user.kind !== 'employee') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  if (!(await isCoordinator(req.user))) {
    throw new HttpError(403, 'forbidden', 'Kun den ansvarlige koordinator og administratorer har adgang');
  }
  next();
}
