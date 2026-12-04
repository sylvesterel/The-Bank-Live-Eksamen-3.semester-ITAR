import { HttpError } from './errors.js';

// The permission table in spec.md is the source of truth for where these are used
export function requireInternal(req, res, next) {
  if (req.user.kind !== 'employee') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Du har ikke adgang');
  next();
}
