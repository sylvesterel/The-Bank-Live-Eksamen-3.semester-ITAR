import { createHash, randomBytes } from 'node:crypto';
import { SESSION_COOKIE, SESSION_IDLE_HOURS, SESSION_TOUCH_SECONDS } from '../config/auth.js';
import { getConfig } from '../config/env.js';
import { getPool } from '../db/pool.js';
import * as sessions from '../repositories/sessions.js';
import { HttpError } from './errors.js';

// Only the hash is stored, so a leaked session table cannot be replayed as cookies
export function hashToken(token) {
  return createHash('sha256').update(token).digest();
}

// Shared by startSession and the test helpers, so both create sessions the same way
export async function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  await sessions.insert(getPool(), hashToken(token), userId);
  return token;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: getConfig().nodeEnv === 'production',
    path: '/',
  };
}

export async function startSession(res, userId) {
  res.cookie(SESSION_COOKIE, await createSession(userId), cookieOptions());
}

// The logout service deletes the row in its own transaction; this only clears the browser side
export function endSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

// Avoids cookie-parser for a single cookie
function readToken(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === SESSION_COOKIE && value) return value;
  }
  return null;
}

export async function requireAuth(req, res, next) {
  const token = readToken(req);
  const tokenHash = token && hashToken(token);
  const session = token && (await sessions.findValid(getPool(), tokenHash, SESSION_IDLE_HOURS));
  if (!session) throw new HttpError(401, 'unauthorized', 'Du er ikke logget ind');

  // Throttled so not every request writes to the database
  if (Date.now() - session.lastSeenAt > SESSION_TOUCH_SECONDS * 1000) {
    await sessions.touch(getPool(), session.sessionId);
  }
  req.user = { id: session.userId, kind: session.kind, role: session.role, sessionTokenHash: tokenHash };
  next();
}
