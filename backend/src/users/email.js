import { HttpError } from '../http/errors.js';

// FR-021: a mail belongs to one user regardless of case, so every entry point normalizes the same way
export const normalizeEmail = (email) => email.trim().toLowerCase();

// app_user.email is the only unique column a request can collide with, so 23505 means the mail is taken
export function rethrowEmailConflict(err) {
  if (err.code === '23505') throw new HttpError(409, 'conflict', 'Mailen er allerede i brug');
  throw err;
}
